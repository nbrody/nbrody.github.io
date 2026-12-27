#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <limits>
#include <memory>
#include <string>
#include <unordered_set>
#include <vector>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define EXPORT
#endif

extern "C" {
__attribute__((import_module("env"), import_name("now_ms")))
double host_now_ms(void);
}

namespace {

enum TcStatus : int32_t {
    TC_OK = 0,
    TC_LIMIT_COSETS = 1,
    TC_LIMIT_TIME = 2,
    TC_LIMIT_MEMORY = 3,
    TC_LIMIT_VERIF = 4,
    TC_LIMIT_LABELS = 5,
};

struct TcResult {
    int32_t status = TC_OK;
    int32_t index = 0;
    int32_t defined = 0;
    std::vector<int32_t> table;
    std::string msg;
};

static TcResult g_tc_res;
static int32_t g_aug_last_status = TC_OK;
static int32_t g_aug_last_defined = 0;
static std::string g_aug_last_msg;

static inline int32_t set_tc_limit(TcStatus st, int32_t defined, const char* msg = "") {
    g_tc_res.status = st;
    g_tc_res.index = 0;
    g_tc_res.defined = defined;
    g_tc_res.table.clear();
    g_tc_res.msg = msg ? msg : "";
    return st;
}

static inline int32_t set_aug_limit(TcStatus st, int32_t defined, const char* msg = "") {
    g_aug_last_status = st;
    g_aug_last_defined = defined;
    g_aug_last_msg = msg ? msg : "";
    return -1;
}

struct VecHash {
    size_t operator()(const std::vector<int32_t>& v) const noexcept {
        uint64_t h = 14695981039346656037ULL ^ (uint64_t)v.size();
        for (int32_t x : v) {
            h ^= (uint32_t)x + 0x9e3779b9U;
            h *= 1099511628211ULL;
        }
        return (size_t)h;
    }
};

struct WordSlice {
    int32_t off;
    int32_t len;
};

struct Ded {
    int32_t c;
    int32_t x;
};

// Packed rotations per first letter: [len, w0, w1, ..., w_{len-1}, ..., 0 (sentinel)]
struct PackedRotations {
    std::vector<std::vector<int32_t>> byFirst;
};

static std::vector<int32_t> free_reduce_general(const int32_t* w, int32_t len) {
    std::vector<int32_t> out;
    out.reserve((size_t)len);
    for (int32_t i = 0; i < len; i++) {
        int32_t x = w[i];
        if (!out.empty() && out.back() == (x ^ 1)) out.pop_back();
        else out.push_back(x);
    }
    return out;
}

static std::vector<int32_t> cyclic_reduce_general(const int32_t* w, int32_t len) {
    std::vector<int32_t> r = free_reduce_general(w, len);
    size_t i = 0;
    size_t j = r.size();
    while (j - i > 1 && r[i] == (r[j - 1] ^ 1)) {
        i++;
        j--;
    }
    if (i == 0 && j == r.size()) return r;
    return std::vector<int32_t>(r.begin() + (ptrdiff_t)i, r.begin() + (ptrdiff_t)j);
}

static std::vector<int32_t> free_reduce_inv(const int32_t* w, int32_t len) {
    std::vector<int32_t> out;
    out.reserve((size_t)len);
    for (int32_t i = 0; i < len; i++) {
        int32_t x = w[i];
        if (!out.empty() && out.back() == x) out.pop_back();
        else out.push_back(x);
    }
    return out;
}

static PackedRotations build_rotations_general(
    int32_t W,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData
) {
    PackedRotations pr;
    pr.byFirst.assign((size_t)W, {});
    std::unordered_set<std::vector<int32_t>, VecHash> seen;
    for (int32_t ri = 0; ri < nRels; ri++) {
        int32_t s0 = relOff[ri], s1 = relOff[ri + 1];
        std::vector<int32_t> r = cyclic_reduce_general(relData + s0, s1 - s0);
        if (r.empty()) continue;
        std::vector<int32_t> inv(r.size());
        for (size_t k = 0; k < r.size(); k++) inv[k] = r[r.size() - 1 - k] ^ 1;
        for (const auto& w : {r, inv}) {
            size_t n = w.size();
            for (size_t i = 0; i < n; i++) {
                std::vector<int32_t> rot;
                rot.reserve(n);
                rot.insert(rot.end(), w.begin() + (ptrdiff_t)i, w.end());
                rot.insert(rot.end(), w.begin(), w.begin() + (ptrdiff_t)i);
                if (seen.insert(rot).second) {
                    int32_t first = rot[0];
                    if (first >= 0 && first < W) {
                        auto& dst = pr.byFirst[(size_t)first];
                        dst.push_back((int32_t)n);
                        dst.insert(dst.end(), rot.begin(), rot.end());
                    }
                }
            }
        }
    }
    for (auto& v : pr.byFirst) v.push_back(0);
    return pr;
}

static PackedRotations build_rotations_inv(
    int32_t W,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData
) {
    PackedRotations pr;
    pr.byFirst.assign((size_t)W, {});
    std::unordered_set<std::vector<int32_t>, VecHash> seen;
    for (int32_t ri = 0; ri < nRels; ri++) {
        int32_t s0 = relOff[ri], s1 = relOff[ri + 1];
        int32_t n = s1 - s0;
        if (n <= 0) continue;
        std::vector<int32_t> r(relData + s0, relData + s1);
        std::vector<int32_t> rev(r.rbegin(), r.rend());
        for (const auto& w : {r, rev}) {
            for (int32_t i = 0; i < n; i++) {
                std::vector<int32_t> rot;
                rot.reserve((size_t)n);
                rot.insert(rot.end(), w.begin() + i, w.end());
                rot.insert(rot.end(), w.begin(), w.begin() + i);
                if (seen.insert(rot).second) {
                    int32_t first = rot[0];
                    if (first >= 0 && first < W) {
                        auto& dst = pr.byFirst[(size_t)first];
                        dst.push_back(n);
                        dst.insert(dst.end(), rot.begin(), rot.end());
                    }
                }
            }
        }
    }
    for (auto& v : pr.byFirst) v.push_back(0);
    return pr;
}

static const char* verify_table_flat(
    const int32_t* T,
    int32_t index,
    int32_t W,
    bool involutive,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    const std::vector<WordSlice>& words,
    const std::vector<int32_t>& wordData
) {
    for (int32_t c = 0; c < index; c++) {
        for (int32_t x = 0; x < W; x++) {
            int32_t d = T[(size_t)c * (size_t)W + (size_t)x];
            if (d < 0 || d >= index) return "undefined entry";
        }
    }
    for (int32_t c = 0; c < index; c++) {
        for (int32_t x = 0; x < W; x++) {
            int32_t ix = involutive ? x : (x ^ 1);
            int32_t d = T[(size_t)c * (size_t)W + (size_t)x];
            if (T[(size_t)d * (size_t)W + (size_t)ix] != c) {
                return involutive ? "a generator is not an involution on cosets" : "inverse letters disagree";
            }
        }
    }
    for (int32_t ri = 0; ri < nRels; ri++) {
        int32_t s0 = relOff[ri], s1 = relOff[ri + 1];
        for (int32_t c = 0; c < index; c++) {
            int32_t d = c;
            for (int32_t k = s0; k < s1; k++) {
                d = T[(size_t)d * (size_t)W + (size_t)relData[k]];
            }
            if (d != c) return "a relator does not close";
        }
    }
    for (const auto& ws : words) {
        int32_t d = 0;
        for (int32_t k = 0; k < ws.len; k++) {
            d = T[(size_t)d * (size_t)W + (size_t)wordData[(size_t)(ws.off + k)]];
        }
        if (d != 0) return "a subgroup generator does not fix coset 1";
    }
    std::vector<uint8_t> seen((size_t)index, 0);
    std::vector<int32_t> st;
    st.reserve((size_t)index);
    seen[0] = 1;
    st.push_back(0);
    int32_t count = 1;
    while (!st.empty()) {
        int32_t c = st.back();
        st.pop_back();
        for (int32_t x = 0; x < W; x++) {
            int32_t d = T[(size_t)c * (size_t)W + (size_t)x];
            if (!seen[(size_t)d]) {
                seen[(size_t)d] = 1;
                st.push_back(d);
                count++;
            }
        }
    }
    if (count != index) return "the coset graph is not connected";
    return nullptr;
}

template <bool Involutive>
struct PlainTc {
    int32_t W = 0;
    int32_t maxCosets = 1;
    int32_t n = 1;
    int32_t cap = 0;
    std::vector<int32_t> table;
    std::vector<int32_t> parent;
    std::vector<Ded> ded;
    std::vector<int32_t> queue;
    double deadline = 0.0;
    bool hasDeadline = false;
    uint32_t steps = 0;
    TcStatus failStatus = TC_OK;

    static inline int32_t invL(int32_t x) { return Involutive ? x : (x ^ 1); }

    bool init(int32_t w, int32_t maxC, double maxMs) {
        W = w;
        maxCosets = std::max<int32_t>(1, maxC);
        n = 1;
        cap = std::min<int32_t>(1024, maxCosets);
        if (cap < 1) cap = 1;
        if (W > 0 && (size_t)cap > (size_t)std::numeric_limits<int32_t>::max() / (size_t)W) {
            failStatus = TC_LIMIT_MEMORY;
            return false;
        }
        table.assign((size_t)cap * (size_t)W, -1);
        parent.resize((size_t)cap);
        parent[0] = 0;
        ded.clear();
        ded.reserve(4096);
        queue.clear();
        queue.reserve(1024);
        steps = 0;
        if (maxMs >= 0.0 && std::isfinite(maxMs)) {
            hasDeadline = true;
            deadline = host_now_ms() + maxMs;
        } else {
            hasDeadline = false;
        }
        failStatus = TC_OK;
        return true;
    }

    inline int32_t find(int32_t c) {
        int32_t* p = parent.data();
        while (p[c] != c) {
            p[c] = p[p[c]];
            c = p[c];
        }
        return c;
    }

    bool grow() {
        if (cap >= maxCosets) {
            failStatus = TC_LIMIT_COSETS;
            return false;
        }
        int32_t cap2 = (cap <= maxCosets / 2) ? cap * 2 : maxCosets;
        if (cap2 <= cap) {
            failStatus = TC_LIMIT_COSETS;
            return false;
        }
        if (W > 0 && (size_t)cap2 > (size_t)std::numeric_limits<size_t>::max() / ((size_t)W * sizeof(int32_t))) {
            failStatus = TC_LIMIT_MEMORY;
            return false;
        }
        table.resize((size_t)cap2 * (size_t)W, -1);
        parent.resize((size_t)cap2);
        cap = cap2;
        return true;
    }

    inline bool check_time() {
        if (hasDeadline && (++steps & 8191U) == 0) {
            if (host_now_ms() > deadline) {
                failStatus = TC_LIMIT_TIME;
                return false;
            }
        }
        return true;
    }

    inline int32_t define(int32_t c, int32_t x, bool pushDed) {
        if (n >= maxCosets) {
            failStatus = TC_LIMIT_COSETS;
            return -1;
        }
        if (n >= cap && !grow()) return -1;
        int32_t d = n++;
        parent[(size_t)d] = d;
        int32_t* T = table.data();
        int32_t ix = invL(x);
        T[(size_t)c * (size_t)W + (size_t)x] = d;
        T[(size_t)d * (size_t)W + (size_t)ix] = c;
        if (pushDed) ded.push_back({c, x});
        return d;
    }

    bool coincidence(int32_t a, int32_t b, bool pushDed) {
        queue.clear();
        int32_t* p = parent.data();
        int32_t* T = table.data();
        auto merge = [&](int32_t u, int32_t v) {
            u = find(u);
            v = find(v);
            if (u == v) return;
            if (v < u) std::swap(u, v);
            p[v] = u;
            queue.push_back(v);
        };
        merge(a, b);
        for (size_t h = 0; h < queue.size(); h++) {
            if (!check_time()) return false;
            int32_t g = queue[h];
            size_t growOff = (size_t)g * (size_t)W;
            for (int32_t x = 0; x < W; x++) {
                int32_t dd = T[growOff + (size_t)x];
                if (dd < 0) continue;
                int32_t ix = invL(x);
                if (T[(size_t)dd * (size_t)W + (size_t)ix] == g) {
                    T[(size_t)dd * (size_t)W + (size_t)ix] = -1;
                }
                int32_t u = find(g);
                int32_t v = find(dd);
                int32_t tu = T[(size_t)u * (size_t)W + (size_t)x];
                int32_t tv = T[(size_t)v * (size_t)W + (size_t)ix];
                if (tu >= 0) merge(v, tu);
                else if (tv >= 0) merge(u, tv);
                else {
                    T[(size_t)u * (size_t)W + (size_t)x] = v;
                    T[(size_t)v * (size_t)W + (size_t)ix] = u;
                    if (pushDed) ded.push_back({u, x});
                }
            }
        }
        return true;
    }

    // Felsch scan: during scan, all live table entries already point to roots (until a coincidence happens)
    inline bool scan_felsch_nodup(int32_t a, const int32_t* w, int32_t len, bool fill) {
        int32_t* T = table.data();
        int32_t f = a, i = 0, b = a, j = len - 1;
        for (;;) {
            while (i <= j) {
                int32_t t = T[(size_t)f * (size_t)W + (size_t)w[i]];
                if (t < 0) break;
                f = t;
                i++;
            }
            if (i > j) {
                if (f != a) return coincidence(f, a, true);
                return true;
            }
            while (j >= i) {
                int32_t t = T[(size_t)b * (size_t)W + (size_t)invL(w[j])];
                if (t < 0) break;
                b = t;
                j--;
            }
            if (j < i) return coincidence(f, b, true);
            if (i == j) {
                int32_t xi = w[i];
                T[(size_t)f * (size_t)W + (size_t)xi] = b;
                T[(size_t)b * (size_t)W + (size_t)invL(xi)] = f;
                ded.push_back({f, xi});
                return true;
            }
            if (!fill) return true;
            if (define(f, w[i], true) < 0) return false;
            T = table.data(); // reload in case grow() reallocated
            if (!check_time()) return false;
        }
    }

    inline bool scan_hlt(int32_t a, const int32_t* w, int32_t len) {
        int32_t* T = table.data();
        int32_t f = a, i = 0, b = a, j = len - 1;
        for (;;) {
            while (i <= j) {
                int32_t t = T[(size_t)f * (size_t)W + (size_t)w[i]];
                if (t < 0) break;
                f = t;
                i++;
            }
            if (i > j) {
                if (f != a) return coincidence(f, a, false);
                return true;
            }
            while (j >= i) {
                int32_t t = T[(size_t)b * (size_t)W + (size_t)invL(w[j])];
                if (t < 0) break;
                b = t;
                j--;
            }
            if (j < i) return coincidence(f, b, false);
            if (i == j) {
                int32_t xi = w[i];
                T[(size_t)f * (size_t)W + (size_t)xi] = b;
                T[(size_t)b * (size_t)W + (size_t)invL(xi)] = f;
                return true;
            }
            if (define(f, w[i], false) < 0) return false;
            T = table.data();
            if (!check_time()) return false;
        }
    }

    bool process_felsch(
        const PackedRotations& pr,
        const std::vector<WordSlice>& words,
        const std::vector<int32_t>& wordData,
        bool scanPartner,
        bool rescanSubgroup
    ) {
        do {
            while (!ded.empty()) {
                if (!check_time()) return false;
                Ded dEntry = ded.back();
                ded.pop_back();
                int32_t x = dEntry.x;
                int32_t c = find(dEntry.c);
                {
                    const int32_t* p = pr.byFirst[(size_t)x].data();
                    for (;;) {
                        int32_t len = *p++;
                        if (len == 0) break;
                        if (parent[(size_t)c] != c) break;
                        if (!scan_felsch_nodup(c, p, len, false)) return false;
                        p += len;
                    }
                }
                if (scanPartner) {
                    int32_t cr = find(c);
                    int32_t d = table[(size_t)cr * (size_t)W + (size_t)x];
                    if (d >= 0) {
                        int32_t dd = find(d);
                        int32_t ix = invL(x);
                        const int32_t* p = pr.byFirst[(size_t)ix].data();
                        for (;;) {
                            int32_t len = *p++;
                            if (len == 0) break;
                            if (parent[(size_t)dd] != dd) break;
                            if (!scan_felsch_nodup(dd, p, len, false)) return false;
                            p += len;
                        }
                    }
                }
            }
            if (rescanSubgroup) {
                for (const auto& ws : words) {
                    if (!scan_felsch_nodup(find(0), wordData.data() + ws.off, ws.len, false)) return false;
                }
            }
        } while (!ded.empty());
        return true;
    }

    int32_t finish_and_verify(
        int32_t nRels,
        const int32_t* relOff,
        const int32_t* relData,
        const std::vector<WordSlice>& words,
        const std::vector<int32_t>& wordData
    ) {
        std::vector<int32_t> num((size_t)n, -1);
        int32_t idx = 0;
        for (int32_t c = 0; c < n; c++) {
            if (parent[(size_t)c] == c) num[(size_t)c] = idx++;
        }
        g_tc_res.table.assign((size_t)idx * (size_t)W, -1);
        int32_t rowIdx = 0;
        for (int32_t c = 0; c < n; c++) {
            if (parent[(size_t)c] != c) continue;
            for (int32_t x = 0; x < W; x++) {
                int32_t dd = table[(size_t)c * (size_t)W + (size_t)x];
                g_tc_res.table[(size_t)rowIdx * (size_t)W + (size_t)x] = (dd < 0) ? -1 : num[(size_t)find(dd)];
            }
            rowIdx++;
        }
        if (const char* err = verify_table_flat(
                g_tc_res.table.data(), idx, W, Involutive, nRels, relOff, relData, words, wordData)) {
            return set_tc_limit(TC_LIMIT_VERIF, n, err);
        }
        g_tc_res.status = TC_OK;
        g_tc_res.index = idx;
        g_tc_res.defined = n;
        g_tc_res.msg.clear();
        return TC_OK;
    }
};

static void prepare_words(
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    bool involutive,
    std::vector<WordSlice>& words,
    std::vector<int32_t>& wordData
) {
    words.clear();
    wordData.clear();
    for (int32_t i = 0; i < nSub; i++) {
        int32_t s0 = subOff[i], s1 = subOff[i + 1];
        std::vector<int32_t> r = involutive
            ? free_reduce_inv(subData + s0, s1 - s0)
            : free_reduce_general(subData + s0, s1 - s0);
        if (r.empty()) continue;
        int32_t off = (int32_t)wordData.size();
        wordData.insert(wordData.end(), r.begin(), r.end());
        words.push_back({off, (int32_t)r.size()});
    }
}

// ───────────────────────── Augmented Felsch State ─────────────────────────

struct AugState {
    int32_t W = 0;
    int32_t index = 0;
    int32_t defined = 0;
    int32_t nodes = 0;
    std::vector<int32_t> table;     // index * W
    std::vector<int32_t> labels;    // index * W (remapped SLP node IDs)
    std::vector<int32_t> live;      // index
    std::vector<int32_t> defParent; // defined
    std::vector<int32_t> defLetter; // defined

    std::vector<uint8_t> kind;
    std::vector<int32_t> slpA;
    std::vector<int32_t> slpB;

    std::vector<double> lenMemo;
    std::vector<uint8_t> lenDone;

    std::vector<uint8_t> expState;
    std::vector<int32_t> expOff;
    std::vector<int32_t> expLen;
    std::vector<int32_t> expMaxLen;
    std::vector<int32_t> expPool;

    std::vector<int32_t> outWord;
    int32_t traceEnd = -1;

    double length(int32_t n0) {
        if (n0 <= 0 || n0 >= (int32_t)kind.size()) return 0.0;
        if (lenDone[(size_t)n0]) return lenMemo[(size_t)n0];
        std::vector<int32_t> st;
        st.push_back(n0);
        while (!st.empty()) {
            int32_t n = st.back();
            if (n <= 0 || lenDone[(size_t)n]) {
                st.pop_back();
                continue;
            }
            uint8_t k = kind[(size_t)n];
            if (k == 1) {
                lenMemo[(size_t)n] = 1.0;
                lenDone[(size_t)n] = 1;
                st.pop_back();
                continue;
            }
            int32_t a = slpA[(size_t)n];
            int32_t b = (k == 2) ? slpB[(size_t)n] : 0;
            bool pushed = false;
            if (a > 0 && !lenDone[(size_t)a]) { st.push_back(a); pushed = true; }
            if (b > 0 && !lenDone[(size_t)b]) { st.push_back(b); pushed = true; }
            if (pushed) continue;
            double la = (a > 0) ? lenMemo[(size_t)a] : 0.0;
            double lb = (b > 0) ? lenMemo[(size_t)b] : 0.0;
            lenMemo[(size_t)n] = la + lb;
            lenDone[(size_t)n] = 1;
            st.pop_back();
        }
        return lenMemo[(size_t)n0];
    }

    static inline void append_reduced(std::vector<int32_t>& dst, const int32_t* b, int32_t blen) {
        int32_t j = 0;
        while (!dst.empty() && j < blen && dst.back() == -b[j]) {
            dst.pop_back();
            j++;
        }
        if (j < blen) {
            dst.insert(dst.end(), b + j, b + blen);
        }
    }

    bool ensure_expanded(int32_t n0, int32_t maxLength) {
        if (n0 == 0) return true;
        if (n0 < 0 || n0 >= (int32_t)kind.size()) return false;
        if (expState[(size_t)n0] == 1) {
            return expLen[(size_t)n0] <= maxLength;
        }
        if (expState[(size_t)n0] == 2 && expMaxLen[(size_t)n0] >= maxLength) {
            return false;
        }
        std::vector<int32_t> st;
        st.push_back(n0);
        auto ready = [&](int32_t id) {
            if (id == 0) return true;
            uint8_t s = expState[(size_t)id];
            if (s == 1) return true;
            if (s == 2 && expMaxLen[(size_t)id] >= maxLength) return true;
            return false;
        };
        while (!st.empty()) {
            int32_t n = st.back();
            if (ready(n)) {
                st.pop_back();
                continue;
            }
            uint8_t k = kind[(size_t)n];
            if (k == 1) {
                int32_t off = (int32_t)expPool.size();
                expPool.push_back(slpA[(size_t)n]);
                expOff[(size_t)n] = off;
                expLen[(size_t)n] = 1;
                expState[(size_t)n] = (1 > maxLength) ? 2 : 1;
                if (expState[(size_t)n] == 2) expMaxLen[(size_t)n] = maxLength;
                st.pop_back();
                continue;
            }
            int32_t a = slpA[(size_t)n];
            int32_t b = (k == 2) ? slpB[(size_t)n] : 0;
            bool pushed = false;
            if (!ready(a)) { st.push_back(a); pushed = true; }
            if (k == 2 && !ready(b)) { st.push_back(b); pushed = true; }
            if (pushed) continue;

            if ((a > 0 && expState[(size_t)a] == 2) || (k == 2 && b > 0 && expState[(size_t)b] == 2)) {
                expState[(size_t)n] = 2;
                expMaxLen[(size_t)n] = maxLength;
                st.pop_back();
                continue;
            }
            if (k == 3) {
                int32_t aOff = expOff[(size_t)a];
                int32_t aLen = expLen[(size_t)a];
                if (aLen > maxLength) {
                    expState[(size_t)n] = 2;
                    expMaxLen[(size_t)n] = maxLength;
                } else {
                    int32_t off = (int32_t)expPool.size();
                    expPool.reserve(expPool.size() + (size_t)aLen);
                    for (int32_t i = aLen - 1; i >= 0; i--) {
                        expPool.push_back(-expPool[(size_t)(aOff + i)]);
                    }
                    expOff[(size_t)n] = off;
                    expLen[(size_t)n] = aLen;
                    expState[(size_t)n] = 1;
                }
                st.pop_back();
                continue;
            }
            int32_t aOff = (a > 0) ? expOff[(size_t)a] : 0;
            int32_t aLen = (a > 0) ? expLen[(size_t)a] : 0;
            int32_t bOff = (b > 0) ? expOff[(size_t)b] : 0;
            int32_t bLen = (b > 0) ? expLen[(size_t)b] : 0;
            int32_t i = aLen, j = 0;
            while (i > 0 && j < bLen && expPool[(size_t)(aOff + i - 1)] == -expPool[(size_t)(bOff + j)]) {
                i--;
                j++;
            }
            int32_t resLen = i + (bLen - j);
            if (resLen > maxLength) {
                expState[(size_t)n] = 2;
                expMaxLen[(size_t)n] = maxLength;
            } else {
                int32_t off = (int32_t)expPool.size();
                expPool.reserve(expPool.size() + (size_t)resLen);
                expPool.insert(expPool.end(), expPool.begin() + aOff, expPool.begin() + aOff + i);
                expPool.insert(expPool.end(), expPool.begin() + bOff + j, expPool.begin() + bOff + bLen);
                expOff[(size_t)n] = off;
                expLen[(size_t)n] = resLen;
                expState[(size_t)n] = 1;
            }
            st.pop_back();
        }
        return expState[(size_t)n0] == 1 && expLen[(size_t)n0] <= maxLength;
    }

    int32_t expand(int32_t n0, int32_t maxLength) {
        if (n0 == 0) {
            outWord.clear();
            return 0;
        }
        if (!ensure_expanded(n0, maxLength)) return -1;
        int32_t off = expOff[(size_t)n0];
        int32_t len = expLen[(size_t)n0];
        outWord.assign(expPool.begin() + off, expPool.begin() + off + len);
        return len;
    }

    int32_t trace_word(int32_t c, const int32_t* w, int32_t wLen, int32_t maxLength) {
        outWord.clear();
        if (c < 0 || c >= index) { traceEnd = -1; return -1; }
        int32_t d = c;
        for (int32_t i = 0; i < wLen; i++) {
            int32_t x = w[i];
            if (x < 0 || x >= W) { traceEnd = -1; return -1; }
            int32_t node = labels[(size_t)d * (size_t)W + (size_t)x];
            if (node != 0) {
                if (!ensure_expanded(node, maxLength)) {
                    traceEnd = -1;
                    return -1;
                }
                int32_t off = expOff[(size_t)node];
                int32_t len = expLen[(size_t)node];
                append_reduced(outWord, expPool.data() + off, len);
                if ((int32_t)outWord.size() > maxLength) {
                    traceEnd = -1;
                    return -1;
                }
            }
            d = table[(size_t)d * (size_t)W + (size_t)x];
        }
        traceEnd = d;
        return (int32_t)outWord.size();
    }
};

static std::vector<std::unique_ptr<AugState>> g_aug_handles;
static std::vector<int32_t> g_aug_free;

static AugState* get_aug(int32_t h) {
    if (h < 0 || h >= (int32_t)g_aug_handles.size()) return nullptr;
    return g_aug_handles[(size_t)h].get();
}

// ───────────────────────── Knuth-Bendix State ─────────────────────────

struct KbRule {
    int32_t lhsOff;
    int32_t lhsLen;
    int32_t rhsOff;
    int32_t rhsLen;
    bool alive;
};

struct KbState {
    int32_t m = 0;
    int32_t W = 0;
    int32_t maxRules = 3000;
    int32_t maxLen = 40;
    double maxWork = std::numeric_limits<double>::infinity();
    double deadline = 0.0;
    bool hasDeadline = false;
    double work = 0.0;
    int32_t live = 0;
    int32_t done = 0;
    bool truncated = false;

    std::vector<KbRule> rules;
    std::vector<int32_t> wordPool; // flat storage for all rule lhs/rhs
    std::vector<int32_t> trieNext; // node * W + slot -> node (-1)
    std::vector<int32_t> trieRule; // node -> rule idx (-1)

    // Reusable scratch buffers (zero heap allocations inside loops)
    std::vector<int32_t> outBuf;
    std::vector<int32_t> pendBuf;
    std::vector<int32_t> eqA;
    std::vector<int32_t> eqB;
    std::vector<int32_t> ovU;
    std::vector<int32_t> ovV;
    std::vector<int32_t> lhsTmp;
    std::vector<int32_t> rhsTmp;
    std::vector<int32_t> cycTmp;
    std::vector<int32_t> invTmp;
    std::vector<int32_t> rotTmp;
    std::vector<int32_t> redTmp;

    inline int32_t slot(int32_t x) const { return x > 0 ? (2 * x - 2) : (-2 * x - 1); }
    static inline int32_t rank_sym(int32_t x) { return x > 0 ? (2 * x) : (-2 * x + 1); }

    static bool shortlex_less_ptr(const int32_t* a, int32_t aLen, const int32_t* b, int32_t bLen) {
        if (aLen != bLen) return aLen < bLen;
        for (int32_t i = 0; i < aLen; i++) {
            if (a[i] != b[i]) return rank_sym(a[i]) < rank_sym(b[i]);
        }
        return false;
    }

    int32_t new_node() {
        int32_t id = (int32_t)trieRule.size();
        trieRule.push_back(-1);
        trieNext.resize(trieNext.size() + (size_t)W, -1);
        return id;
    }

    void init(int32_t gens, int32_t maxR, int32_t maxL, double maxW, double deadlineMs) {
        m = gens;
        W = 2 * m;
        maxRules = maxR;
        maxLen = maxL;
        maxWork = (maxW < 0.0) ? std::numeric_limits<double>::infinity() : maxW;
        if (deadlineMs >= 0.0 && std::isfinite(deadlineMs)) {
            hasDeadline = true;
            deadline = deadlineMs;
        } else {
            hasDeadline = false;
        }
        work = 0.0;
        live = 0;
        done = 0;
        truncated = false;
        rules.clear();
        rules.reserve(256);
        wordPool.clear();
        wordPool.reserve(4096);
        trieNext.clear();
        trieNext.reserve(4096);
        trieRule.clear();
        trieRule.reserve(512);
        new_node(); // root 0
        for (int32_t x = 1; x <= m; x++) {
            int32_t pair1[2] = {x, -x};
            int32_t pair2[2] = {-x, x};
            add_rule(pair1, 2, nullptr, 0);
            add_rule(pair2, 2, nullptr, 0);
        }
    }

    int32_t add_rule(const int32_t* lhs, int32_t lhsLen, const int32_t* rhs, int32_t rhsLen) {
        int32_t id = (int32_t)rules.size();
        int32_t lOff = (int32_t)wordPool.size();
        wordPool.insert(wordPool.end(), lhs, lhs + lhsLen);
        int32_t rOff = (int32_t)wordPool.size();
        if (rhsLen > 0) wordPool.insert(wordPool.end(), rhs, rhs + rhsLen);
        rules.push_back({lOff, lhsLen, rOff, rhsLen, true});
        live++;

        int32_t node = 0;
        for (int32_t i = lhsLen - 1; i >= 0; i--) {
            int32_t s = slot(lhs[i]);
            int32_t nxt = trieNext[(size_t)node * (size_t)W + (size_t)s];
            if (nxt < 0) {
                nxt = new_node();
                trieNext[(size_t)node * (size_t)W + (size_t)s] = nxt;
            }
            node = nxt;
        }
        trieRule[(size_t)node] = id;
        return id;
    }

    void kill_rule(int32_t id) {
        KbRule& r = rules[(size_t)id];
        if (!r.alive) return;
        r.alive = false;
        live--;
        int32_t node = 0;
        const int32_t* L = wordPool.data() + r.lhsOff;
        for (int32_t i = r.lhsLen - 1; i >= 0 && node >= 0; i--) {
            node = trieNext[(size_t)node * (size_t)W + (size_t)slot(L[i])];
        }
        if (node >= 0 && trieRule[(size_t)node] == id) {
            trieRule[(size_t)node] = -1;
        }
    }

    bool reduce_into(const int32_t* w, int32_t len, std::vector<int32_t>& out) {
        out.clear();
        pendBuf.resize((size_t)len);
        for (int32_t i = 0; i < len; i++) {
            pendBuf[(size_t)i] = w[len - 1 - i];
        }
        int32_t guard = 0;
        const int32_t* tNext = trieNext.data();
        const int32_t* tRule = trieRule.data();
        const int32_t* pool = wordPool.data();
        const KbRule* rPtr = rules.data();
        double wCount = 0.0;
        while (!pendBuf.empty()) {
            if (++guard > 2000000) {
                work += wCount;
                return false;
            }
            wCount += 1.0;
            out.push_back(pendBuf.back());
            pendBuf.pop_back();
            int32_t node = 0;
            int32_t hit = -1;
            int32_t hitLen = 0;
            const int32_t* outD = out.data();
            int32_t outSz = (int32_t)out.size();
            for (int32_t t = outSz - 1; t >= 0; t--) {
                node = tNext[(size_t)node * (size_t)W + (size_t)slot(outD[t])];
                if (node < 0) break;
                int32_t rid = tRule[node];
                if (rid >= 0) {
                    hit = rid;
                    hitLen = outSz - t;
                    break;
                }
            }
            if (hit >= 0) {
                out.resize((size_t)(outSz - hitLen));
                const KbRule& hr = rPtr[hit];
                const int32_t* rhs = pool + hr.rhsOff;
                for (int32_t j = hr.rhsLen - 1; j >= 0; j--) {
                    pendBuf.push_back(rhs[j]);
                }
            }
        }
        work += wCount;
        return true;
    }

    bool equate(const int32_t* u, int32_t uLen, const int32_t* v, int32_t vLen) {
        if (!reduce_into(u, uLen, eqA)) return false;
        if (!reduce_into(v, vLen, eqB)) return false;
        if (eqA.size() == eqB.size() && std::equal(eqA.begin(), eqA.end(), eqB.begin())) return true;
        const int32_t* a = eqA.data();
        int32_t aLen = (int32_t)eqA.size();
        const int32_t* b = eqB.data();
        int32_t bLen = (int32_t)eqB.size();
        if (shortlex_less_ptr(a, aLen, b, bLen)) {
            std::swap(a, b);
            std::swap(aLen, bLen);
        }
        if (aLen > maxLen || live >= maxRules) {
            truncated = true;
            return true;
        }
        add_rule(a, aLen, b, bLen);
        return true;
    }

    bool reducible_lhs(int32_t id) const {
        const KbRule& r = rules[(size_t)id];
        const int32_t* w = wordPool.data() + r.lhsOff;
        const int32_t len = r.lhsLen;
        const int32_t* tNext = trieNext.data();
        const int32_t* tRule = trieRule.data();
        for (int32_t e = len - 1; e >= 0; e--) {
            int32_t node = 0;
            for (int32_t t = e; t >= 0; t--) {
                node = tNext[(size_t)node * (size_t)W + (size_t)slot(w[t])];
                if (node < 0) break;
                int32_t rid = tRule[node];
                if (rid >= 0 && rid != id) return true;
            }
        }
        return false;
    }

    static bool contains_subword_ptr(const int32_t* hay, int32_t L, const int32_t* needle, int32_t k) {
        if (k > L) return false;
        if (k == 0) return true;
        int32_t first = needle[0];
        for (int32_t s = 0; s <= L - k; s++) {
            if (hay[s] != first) continue;
            bool ok = true;
            for (int32_t t = 1; t < k; t++) {
                if (hay[s + t] != needle[t]) { ok = false; break; }
            }
            if (ok) return true;
        }
        return false;
    }

    static void cyclic_reduce_into(const int32_t* w, int32_t len, std::vector<int32_t>& o) {
        o.clear();
        for (int32_t i = 0; i < len; i++) {
            int32_t x = w[i];
            if (!o.empty() && o.back() == -x) o.pop_back();
            else o.push_back(x);
        }
        size_t i = 0, j = o.size();
        while (j - i > 1 && o[i] == -o[j - 1]) { i++; j--; }
        if (i > 0) {
            size_t n = j - i;
            for (size_t t = 0; t < n; t++) o[t] = o[i + t];
            o.resize(n);
        } else if (j < o.size()) {
            o.resize(j);
        }
    }

    bool add_relator(const int32_t* rIn, int32_t rLen) {
        cyclic_reduce_into(rIn, rLen, cycTmp);
        if (cycTmp.empty()) return true;
        size_t n = cycTmp.size();
        invTmp.resize(n);
        for (size_t k = 0; k < n; k++) invTmp[k] = -cycTmp[n - 1 - k];
        for (int pass = 0; pass < 2; pass++) {
            const int32_t* u = (pass == 0) ? cycTmp.data() : invTmp.data();
            for (size_t i = 0; i < n; i++) {
                if (work > maxWork || (hasDeadline && host_now_ms() > deadline)) {
                    truncated = true;
                    return true;
                }
                size_t h = (n + 2) / 2;
                lhsTmp.resize(h);
                for (size_t t = 0; t < h; t++) lhsTmp[t] = u[(i + t) % n];
                size_t rlen = n - h;
                rhsTmp.resize(rlen);
                for (size_t t = 0; t < rlen; t++) rhsTmp[t] = -u[(i + n - 1 - t) % n];
                if (!equate(lhsTmp.data(), (int32_t)h, rhsTmp.data(), (int32_t)rlen)) return false;
            }
        }
        return true;
    }

    bool overlaps(int32_t id1, int32_t id2) {
        int32_t pLen = rules[(size_t)id1].lhsLen;
        int32_t qLen = rules[(size_t)id2].lhsLen;
        int32_t lim = std::min(pLen, qLen);
        for (int32_t k = 1; k < lim; k++) {
            const KbRule& r1 = rules[(size_t)id1];
            const KbRule& r2 = rules[(size_t)id2];
            if (!r1.alive || !r2.alive) return true;
            const int32_t* p = wordPool.data() + r1.lhsOff;
            const int32_t* q = wordPool.data() + r2.lhsOff;
            bool ok = true;
            for (int32_t t = 0; t < k; t++) {
                if (p[pLen - k + t] != q[t]) { ok = false; break; }
            }
            if (!ok) continue;
            const int32_t* r1rhs = wordPool.data() + r1.rhsOff;
            const int32_t* r2rhs = wordPool.data() + r2.rhsOff;
            ovU.resize((size_t)(r1.rhsLen + qLen - k));
            std::copy(r1rhs, r1rhs + r1.rhsLen, ovU.begin());
            std::copy(q + k, q + qLen, ovU.begin() + r1.rhsLen);

            ovV.resize((size_t)(pLen - k + r2.rhsLen));
            std::copy(p, p + (pLen - k), ovV.begin());
            std::copy(r2rhs, r2rhs + r2.rhsLen, ovV.begin() + (pLen - k));
            if (!equate(ovU.data(), (int32_t)ovU.size(), ovV.data(), (int32_t)ovV.size())) return false;
        }
        return true;
    }

    int32_t complete() {
        uint32_t ticks = 0;
        for (size_t i = (size_t)done; i < rules.size(); i++) {
            if (work > maxWork || live >= maxRules || (hasDeadline && (++ticks & 63U) == 0 && host_now_ms() > deadline)) {
                truncated = true;
                done = (int32_t)i;
                return 0;
            }
            if (!rules[i].alive) continue;
            if (reducible_lhs((int32_t)i)) {
                kill_rule((int32_t)i);
                const KbRule ri = rules[i];
                lhsTmp.assign(wordPool.data() + ri.lhsOff, wordPool.data() + ri.lhsOff + ri.lhsLen);
                rhsTmp.assign(wordPool.data() + ri.rhsOff, wordPool.data() + ri.rhsOff + ri.rhsLen);
                if (!equate(lhsTmp.data(), (int32_t)lhsTmp.size(), rhsTmp.data(), (int32_t)rhsTmp.size())) return -1;
                continue;
            }
            {
                const KbRule ri = rules[i];
                rhsTmp.assign(wordPool.data() + ri.rhsOff, wordPool.data() + ri.rhsOff + ri.rhsLen);
                if (!reduce_into(rhsTmp.data(), (int32_t)rhsTmp.size(), redTmp)) return -1;
                if (redTmp.size() <= (size_t)ri.rhsLen) {
                    std::copy(redTmp.begin(), redTmp.end(), wordPool.data() + ri.rhsOff);
                    rules[i].rhsLen = (int32_t)redTmp.size();
                } else {
                    int32_t newOff = (int32_t)wordPool.size();
                    wordPool.insert(wordPool.end(), redTmp.begin(), redTmp.end());
                    rules[i].rhsOff = newOff;
                    rules[i].rhsLen = (int32_t)redTmp.size();
                }
            }
            for (size_t j = 0; j <= i && rules[i].alive; j++) {
                if (!rules[j].alive) continue;
                if (j != i) {
                    const KbRule rj = rules[j];
                    const KbRule ri = rules[i];
                    if (contains_subword_ptr(
                            wordPool.data() + rj.lhsOff, rj.lhsLen,
                            wordPool.data() + ri.lhsOff, ri.lhsLen)) {
                        kill_rule((int32_t)j);
                        lhsTmp.assign(wordPool.data() + rj.lhsOff, wordPool.data() + rj.lhsOff + rj.lhsLen);
                        rhsTmp.assign(wordPool.data() + rj.rhsOff, wordPool.data() + rj.rhsOff + rj.rhsLen);
                        if (!equate(lhsTmp.data(), (int32_t)lhsTmp.size(), rhsTmp.data(), (int32_t)rhsTmp.size())) return -1;
                        if (reducible_lhs((int32_t)i)) {
                            kill_rule((int32_t)i);
                            const KbRule ri2 = rules[i];
                            lhsTmp.assign(wordPool.data() + ri2.lhsOff, wordPool.data() + ri2.lhsOff + ri2.lhsLen);
                            rhsTmp.assign(wordPool.data() + ri2.rhsOff, wordPool.data() + ri2.rhsOff + ri2.rhsLen);
                            if (!equate(lhsTmp.data(), (int32_t)lhsTmp.size(), rhsTmp.data(), (int32_t)rhsTmp.size())) return -1;
                            break;
                        }
                        continue;
                    }
                }
                if (!overlaps((int32_t)i, (int32_t)j)) return -1;
                if (i != j && !overlaps((int32_t)j, (int32_t)i)) return -1;
                if (rules[i].alive && reducible_lhs((int32_t)i)) {
                    kill_rule((int32_t)i);
                    const KbRule ri2 = rules[i];
                    lhsTmp.assign(wordPool.data() + ri2.lhsOff, wordPool.data() + ri2.lhsOff + ri2.lhsLen);
                    rhsTmp.assign(wordPool.data() + ri2.rhsOff, wordPool.data() + ri2.rhsOff + ri2.rhsLen);
                    if (!equate(lhsTmp.data(), (int32_t)lhsTmp.size(), rhsTmp.data(), (int32_t)rhsTmp.size())) return -1;
                    break;
                }
            }
        }
        done = (int32_t)rules.size();
        return truncated ? 0 : 1;
    }

    int32_t kills(const int32_t* rIn, int32_t rLen) {
        cyclic_reduce_into(rIn, rLen, cycTmp);
        if (cycTmp.empty()) return 1;
        size_t n = cycTmp.size();
        rotTmp.resize(n);
        for (size_t i = 0; i < n; i++) {
            for (size_t t = 0; t < n; t++) rotTmp[t] = cycTmp[(i + t) % n];
            if (!reduce_into(rotTmp.data(), (int32_t)n, redTmp)) return -1;
            cyclic_reduce_into(redTmp.data(), (int32_t)redTmp.size(), lhsTmp);
            if (lhsTmp.empty()) return 1;
        }
        return 0;
    }
};

static std::vector<std::unique_ptr<KbState>> g_kb_handles;
static std::vector<int32_t> g_kb_free;

static KbState* get_kb(int32_t h) {
    if (h < 0 || h >= (int32_t)g_kb_handles.size()) return nullptr;
    return g_kb_handles[(size_t)h].get();
}

struct KbPruneResult {
    int32_t count = 0;
    int32_t dropped = 0;
    int32_t status = 0;
    std::vector<int32_t> offsets;
    std::vector<int32_t> data;
};
static KbPruneResult g_prune_res;

} // namespace

extern "C" {

EXPORT void* wasm_alloc(size_t n) {
    return std::malloc(n ? n : 1);
}

EXPORT void wasm_free(void* p) {
    std::free(p);
}

EXPORT int32_t tc_res_status(void) { return g_tc_res.status; }
EXPORT int32_t tc_res_index(void) { return g_tc_res.index; }
EXPORT int32_t tc_res_defined(void) { return g_tc_res.defined; }
EXPORT const int32_t* tc_res_table_ptr(void) { return g_tc_res.table.data(); }
EXPORT const char* tc_res_msg_ptr(void) { return g_tc_res.msg.c_str(); }

EXPORT int32_t tc_felsch_general(
    int32_t nGens,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    int32_t maxCosets,
    double maxMs
) {
    if (nGens < 0) return set_tc_limit(TC_LIMIT_VERIF, 0, "negative generators");
    int32_t W = 2 * nGens;
    PackedRotations pr = build_rotations_general(W, nRels, relOff, relData);

    std::vector<WordSlice> words;
    std::vector<int32_t> wordData;
    prepare_words(nSub, subOff, subData, false, words, wordData);

    PlainTc<false> tc;
    if (!tc.init(W, maxCosets, maxMs)) {
        return set_tc_limit(tc.failStatus, 1, "memory");
    }
    for (const auto& ws : words) {
        if (!tc.scan_felsch_nodup(0, wordData.data() + ws.off, ws.len, true)) {
            return set_tc_limit(tc.failStatus, tc.n);
        }
    }
    if (!tc.process_felsch(pr, words, wordData, true, true)) {
        return set_tc_limit(tc.failStatus, tc.n);
    }
    for (int32_t c = 0; c < tc.n; c++) {
        if (tc.parent[(size_t)c] != c) continue;
        for (int32_t x = 0; x < W && tc.parent[(size_t)c] == c; x++) {
            if (tc.table[(size_t)c * (size_t)W + (size_t)x] < 0) {
                if (tc.define(c, x, true) < 0) return set_tc_limit(tc.failStatus, tc.n);
                if (!tc.process_felsch(pr, words, wordData, true, true)) {
                    return set_tc_limit(tc.failStatus, tc.n);
                }
            }
            if (!tc.check_time()) return set_tc_limit(tc.failStatus, tc.n);
        }
    }
    return tc.finish_and_verify(nRels, relOff, relData, words, wordData);
}

EXPORT int32_t tc_hlt_general(
    int32_t nGens,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    int32_t maxCosets,
    double maxMs
) {
    if (nGens < 0) return set_tc_limit(TC_LIMIT_VERIF, 0, "negative generators");
    int32_t W = 2 * nGens;
    std::vector<WordSlice> words;
    std::vector<int32_t> wordData;
    prepare_words(nSub, subOff, subData, false, words, wordData);

    PlainTc<false> tc;
    if (!tc.init(W, maxCosets, maxMs)) {
        return set_tc_limit(tc.failStatus, 1, "memory");
    }
    for (const auto& ws : words) {
        if (!tc.scan_hlt(0, wordData.data() + ws.off, ws.len)) {
            return set_tc_limit(tc.failStatus, tc.n);
        }
    }
    for (int32_t c = 0; c < tc.n; c++) {
        if (tc.parent[(size_t)c] == c) {
            for (int32_t ri = 0; ri < nRels; ri++) {
                if (tc.parent[(size_t)c] != c) break;
                int32_t s0 = relOff[ri], s1 = relOff[ri + 1];
                if (!tc.scan_hlt(c, relData + s0, s1 - s0)) {
                    return set_tc_limit(tc.failStatus, tc.n);
                }
            }
            if (c == 0) {
                for (const auto& ws : words) {
                    if (tc.parent[0] != 0) break;
                    if (!tc.scan_hlt(tc.find(0), wordData.data() + ws.off, ws.len)) {
                        return set_tc_limit(tc.failStatus, tc.n);
                    }
                }
            }
            if (tc.parent[(size_t)c] == c) {
                for (int32_t x = 0; x < W; x++) {
                    if (tc.table[(size_t)c * (size_t)W + (size_t)x] < 0) {
                        if (tc.define(c, x, false) < 0) return set_tc_limit(tc.failStatus, tc.n);
                    }
                }
            }
        }
        if (tc.hasDeadline && ((c + 1) & 1023) == 0 && host_now_ms() > tc.deadline) {
            return set_tc_limit(TC_LIMIT_TIME, tc.n);
        }
    }
    return tc.finish_and_verify(nRels, relOff, relData, words, wordData);
}

EXPORT int32_t tc_felsch_involutions(
    int32_t W,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    int32_t maxCosets,
    double maxMs
) {
    if (W < 0) return set_tc_limit(TC_LIMIT_VERIF, 0, "negative generators");
    PackedRotations pr = build_rotations_inv(W, nRels, relOff, relData);

    std::vector<WordSlice> words;
    std::vector<int32_t> wordData;
    prepare_words(nSub, subOff, subData, true, words, wordData);

    PlainTc<true> tc;
    if (!tc.init(W, maxCosets, maxMs)) {
        return set_tc_limit(tc.failStatus, 1, "memory");
    }
    auto scanAndFillSub = [&](int32_t a, const int32_t* w, int32_t len) -> bool {
        for (;;) {
            int32_t* T = tc.table.data();
            int32_t f = a, i = 0, b = a, j = len - 1;
            while (i <= j) {
                int32_t t = T[(size_t)f * (size_t)W + (size_t)w[i]];
                if (t < 0) break;
                f = t;
                i++;
            }
            if (i > j) {
                if (f != a && !tc.coincidence(f, a, true)) return false;
                return tc.process_felsch(pr, words, wordData, false, false);
            }
            while (j >= i) {
                int32_t t = T[(size_t)b * (size_t)W + (size_t)w[j]];
                if (t < 0) break;
                b = t;
                j--;
            }
            if (j < i) {
                if (!tc.coincidence(f, b, true)) return false;
                return tc.process_felsch(pr, words, wordData, false, false);
            }
            if (i == j) {
                int32_t xi = w[i];
                T[(size_t)f * (size_t)W + (size_t)xi] = b;
                T[(size_t)b * (size_t)W + (size_t)xi] = f;
                tc.ded.push_back({f, xi});
                return tc.process_felsch(pr, words, wordData, false, false);
            }
            if (tc.define(f, w[i], true) < 0) return false;
            if (!tc.process_felsch(pr, words, wordData, false, false)) return false;
            a = tc.find(a);
            if (!tc.check_time()) return false;
        }
    };

    for (const auto& ws : words) {
        if (!scanAndFillSub(tc.find(0), wordData.data() + ws.off, ws.len)) {
            return set_tc_limit(tc.failStatus, tc.n);
        }
    }
    for (int32_t c = 0; c < tc.n; c++) {
        if (tc.parent[(size_t)c] == c) {
            for (int32_t x = 0; x < W; x++) {
                if (tc.parent[(size_t)c] != c) break;
                if (tc.table[(size_t)c * (size_t)W + (size_t)x] < 0) {
                    if (tc.define(c, x, true) < 0) return set_tc_limit(tc.failStatus, tc.n);
                    if (!tc.process_felsch(pr, words, wordData, false, false)) {
                        return set_tc_limit(tc.failStatus, tc.n);
                    }
                }
            }
        }
        if (tc.hasDeadline && ((c + 1) & 1023) == 0 && host_now_ms() > tc.deadline) {
            return set_tc_limit(TC_LIMIT_TIME, tc.n);
        }
    }
    return tc.finish_and_verify(nRels, relOff, relData, words, wordData);
}

EXPORT int32_t tc_hlt_involutions(
    int32_t W,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    int32_t maxCosets,
    double maxMs
) {
    if (W < 0) return set_tc_limit(TC_LIMIT_VERIF, 0, "negative generators");
    std::vector<WordSlice> words;
    std::vector<int32_t> wordData;
    prepare_words(nSub, subOff, subData, true, words, wordData);

    PlainTc<true> tc;
    if (!tc.init(W, maxCosets, maxMs)) {
        return set_tc_limit(tc.failStatus, 1, "memory");
    }
    for (const auto& ws : words) {
        if (!tc.scan_hlt(0, wordData.data() + ws.off, ws.len)) {
            return set_tc_limit(tc.failStatus, tc.n);
        }
    }
    for (int32_t c = 0; c < tc.n; c++) {
        if (tc.parent[(size_t)c] == c) {
            for (int32_t ri = 0; ri < nRels; ri++) {
                if (tc.parent[(size_t)c] != c) break;
                int32_t s0 = relOff[ri], s1 = relOff[ri + 1];
                if (!tc.scan_hlt(c, relData + s0, s1 - s0)) {
                    return set_tc_limit(tc.failStatus, tc.n);
                }
            }
            if (c == 0) {
                for (const auto& ws : words) {
                    if (tc.parent[0] != 0) break;
                    if (!tc.scan_hlt(tc.find(0), wordData.data() + ws.off, ws.len)) {
                        return set_tc_limit(tc.failStatus, tc.n);
                    }
                }
            }
            if (tc.parent[(size_t)c] == c) {
                for (int32_t x = 0; x < W; x++) {
                    if (tc.table[(size_t)c * (size_t)W + (size_t)x] < 0) {
                        if (tc.define(c, x, false) < 0) return set_tc_limit(tc.failStatus, tc.n);
                    }
                }
            }
        }
        if (tc.hasDeadline && ((c + 1) & 1023) == 0 && host_now_ms() > tc.deadline) {
            return set_tc_limit(TC_LIMIT_TIME, tc.n);
        }
    }
    return tc.finish_and_verify(nRels, relOff, relData, words, wordData);
}

// ───────────────────────── Augmented Felsch Exports ─────────────────────────

EXPORT int32_t tc_aug_last_status(void) { return g_aug_last_status; }
EXPORT int32_t tc_aug_last_defined(void) { return g_aug_last_defined; }
EXPORT const char* tc_aug_last_msg_ptr(void) { return g_aug_last_msg.c_str(); }

EXPORT int32_t tc_felsch_augmented(
    int32_t nGens,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    int32_t nSub,
    const int32_t* subOff,
    const int32_t* subData,
    int32_t maxCosets,
    double maxMs,
    int32_t maxNodes
) {
    if (nGens < 0) return set_aug_limit(TC_LIMIT_VERIF, 0, "negative generators");
    int32_t W = 2 * nGens;
    int32_t maxC = std::max<int32_t>(1, maxCosets);
    int32_t maxN = std::max<int32_t>(1, maxNodes);

    std::vector<uint8_t> kind{0};
    std::vector<int32_t> slpA{0}, slpB{0};
    kind.reserve(4096);
    slpA.reserve(4096);
    slpB.reserve(4096);
    TcStatus failStatus = TC_OK;

    auto mkNode = [&](uint8_t k, int32_t a, int32_t b) -> int32_t {
        if ((int32_t)kind.size() >= maxN) {
            failStatus = TC_LIMIT_LABELS;
            return -1;
        }
        int32_t id = (int32_t)kind.size();
        kind.push_back(k);
        slpA.push_back(a);
        slpB.push_back(b);
        return id;
    };
    auto cat = [&](int32_t a, int32_t b) -> int32_t {
        if (a == 0) return b;
        if (b == 0) return a;
        return mkNode(2, a, b);
    };
    auto inv = [&](int32_t a) -> int32_t {
        if (a == 0) return 0;
        if (kind[(size_t)a] == 3) return slpA[(size_t)a];
        return mkNode(3, a, 0);
    };

    PackedRotations pr = build_rotations_general(W, nRels, relOff, relData);

    struct SubWord {
        WordSlice slice;
        int32_t target;
    };
    std::vector<SubWord> subWords;
    std::vector<int32_t> subWordData;
    for (int32_t s = 0; s < nSub; s++) {
        int32_t s0 = subOff[s], s1 = subOff[s + 1];
        std::vector<int32_t> r = free_reduce_general(subData + s0, s1 - s0);
        if (r.empty()) continue;
        int32_t tgt = mkNode(1, s + 1, 0);
        if (tgt < 0) return set_aug_limit(failStatus, 1);
        int32_t off = (int32_t)subWordData.size();
        subWordData.insert(subWordData.end(), r.begin(), r.end());
        subWords.push_back({{off, (int32_t)r.size()}, tgt});
    }

    int32_t cap = std::min<int32_t>(1024, maxC);
    if (W > 0 && (size_t)cap > (size_t)std::numeric_limits<int32_t>::max() / (size_t)W) {
        return set_aug_limit(TC_LIMIT_MEMORY, 1);
    }
    int32_t n = 1;
    std::vector<int32_t> table((size_t)cap * (size_t)W, -1);
    std::vector<int32_t> lab((size_t)cap * (size_t)W, 0);
    std::vector<int32_t> parent((size_t)cap);
    std::vector<int32_t> mult((size_t)cap);
    std::vector<int32_t> defP((size_t)cap, -1);
    std::vector<int32_t> defL((size_t)cap, -1);
    parent[0] = 0;
    mult[0] = 0;

    std::vector<Ded> ded;
    std::vector<int32_t> queue, path;
    ded.reserve(4096);
    queue.reserve(1024);
    path.reserve(64);
    bool hasDeadline = (maxMs >= 0.0 && std::isfinite(maxMs));
    double deadline = hasDeadline ? (host_now_ms() + maxMs) : 0.0;
    uint32_t steps = 0;

    auto checkTime = [&]() -> bool {
        if (hasDeadline && (++steps & 8191U) == 0) {
            if (host_now_ms() > deadline) {
                failStatus = TC_LIMIT_TIME;
                return false;
            }
        }
        return true;
    };

    auto grow = [&]() -> bool {
        if (cap >= maxC) {
            failStatus = TC_LIMIT_COSETS;
            return false;
        }
        int32_t cap2 = (cap <= maxC / 2) ? cap * 2 : maxC;
        if (cap2 <= cap) {
            failStatus = TC_LIMIT_COSETS;
            return false;
        }
        if (W > 0 && (size_t)cap2 > (size_t)std::numeric_limits<size_t>::max() / ((size_t)W * sizeof(int32_t))) {
            failStatus = TC_LIMIT_MEMORY;
            return false;
        }
        table.resize((size_t)cap2 * (size_t)W, -1);
        lab.resize((size_t)cap2 * (size_t)W, 0);
        parent.resize((size_t)cap2);
        mult.resize((size_t)cap2);
        defP.resize((size_t)cap2, -1);
        defL.resize((size_t)cap2, -1);
        cap = cap2;
        return true;
    };

    int32_t fm = 0;
    auto find_slow = [&](int32_t c) -> int32_t {
        path.clear();
        int32_t r = c;
        while (parent[(size_t)r] != r) {
            path.push_back(r);
            r = parent[(size_t)r];
        }
        int32_t acc = 0;
        for (ptrdiff_t i = (ptrdiff_t)path.size() - 1; i >= 0; i--) {
            int32_t v = path[(size_t)i];
            acc = cat(mult[(size_t)v], acc);
            if (acc < 0) return -1;
            parent[(size_t)v] = r;
            mult[(size_t)v] = acc;
        }
        fm = mult[(size_t)c];
        return r;
    };
    auto find = [&](int32_t c) -> int32_t {
        if (parent[(size_t)c] == c) {
            fm = 0;
            return c;
        }
        return find_slow(c);
    };

    auto define = [&](int32_t c, int32_t x) -> int32_t {
        if (n >= maxC) {
            failStatus = TC_LIMIT_COSETS;
            return -1;
        }
        if (n >= cap && !grow()) return -1;
        int32_t d = n++;
        parent[(size_t)d] = d;
        mult[(size_t)d] = 0;
        defP[(size_t)d] = c;
        defL[(size_t)d] = x;
        table[(size_t)c * (size_t)W + (size_t)x] = d;
        table[(size_t)d * (size_t)W + (size_t)(x ^ 1)] = c;
        ded.push_back({c, x});
        return d;
    };

    auto merge = [&](int32_t u, int32_t v, int32_t w) -> bool {
        int32_t ru = find(u);
        if (ru < 0) return false;
        int32_t mu = fm;
        int32_t rv = find(v);
        if (rv < 0) return false;
        int32_t mv = fm;
        if (ru == rv) return true;
        int32_t imu = inv(mu);
        if (imu < 0) return false;
        int32_t t1 = cat(imu, w);
        if (t1 < 0) return false;
        int32_t X = cat(t1, mv);
        if (X < 0) return false;
        if (ru < rv) {
            int32_t iX = inv(X);
            if (iX < 0) return false;
            parent[(size_t)rv] = ru;
            mult[(size_t)rv] = iX;
            queue.push_back(rv);
        } else {
            parent[(size_t)ru] = rv;
            mult[(size_t)ru] = X;
            queue.push_back(ru);
        }
        return true;
    };

    auto coincidence = [&](int32_t u0, int32_t v0, int32_t w0) -> bool {
        queue.clear();
        if (!merge(u0, v0, w0)) return false;
        for (size_t h = 0; h < queue.size(); h++) {
            if (!checkTime()) return false;
            int32_t g = queue[h];
            size_t growOff = (size_t)g * (size_t)W;
            for (int32_t x = 0; x < W; x++) {
                int32_t dd = table[growOff + (size_t)x];
                if (dd < 0) continue;
                int32_t L = lab[growOff + (size_t)x];
                if (table[(size_t)dd * (size_t)W + (size_t)(x ^ 1)] == g) {
                    table[(size_t)dd * (size_t)W + (size_t)(x ^ 1)] = -1;
                }
                int32_t ug = find(g);
                if (ug < 0) return false;
                int32_t mg = fm;
                int32_t vd = find(dd);
                if (vd < 0) return false;
                int32_t md = fm;
                int32_t img = inv(mg);
                if (img < 0) return false;
                int32_t e1 = cat(img, L);
                if (e1 < 0) return false;
                int32_t E = cat(e1, md);
                if (E < 0) return false;

                int32_t e = table[(size_t)ug * (size_t)W + (size_t)x];
                if (e >= 0) {
                    int32_t M = lab[(size_t)ug * (size_t)W + (size_t)x];
                    int32_t iE = inv(E);
                    if (iE < 0) return false;
                    int32_t em = cat(iE, M);
                    if (em < 0) return false;
                    if (!merge(vd, e, em)) return false;
                } else {
                    int32_t f2 = table[(size_t)vd * (size_t)W + (size_t)(x ^ 1)];
                    if (f2 >= 0) {
                        int32_t N = lab[(size_t)vd * (size_t)W + (size_t)(x ^ 1)];
                        int32_t iN = inv(N);
                        int32_t iE = inv(E);
                        if (iN < 0 || iE < 0) return false;
                        int32_t ine = cat(iN, iE);
                        if (ine < 0) return false;
                        if (!merge(f2, ug, ine)) return false;
                    } else {
                        int32_t iE = inv(E);
                        if (iE < 0) return false;
                        table[(size_t)ug * (size_t)W + (size_t)x] = vd;
                        lab[(size_t)ug * (size_t)W + (size_t)x] = E;
                        table[(size_t)vd * (size_t)W + (size_t)(x ^ 1)] = ug;
                        lab[(size_t)vd * (size_t)W + (size_t)(x ^ 1)] = iE;
                        ded.push_back({ug, x});
                    }
                }
            }
        }
        queue.clear();
        return true;
    };

    auto scan = [&](int32_t a, const int32_t* w, int32_t len, bool fill, int32_t target) -> bool {
        int32_t f = a, i = 0, F = 0, b = a, j = len - 1, Bk = 0;
        for (;;) {
            while (i <= j) {
                int32_t xi = w[i];
                int32_t d = table[(size_t)f * (size_t)W + (size_t)xi];
                if (d < 0) break;
                int32_t L = lab[(size_t)f * (size_t)W + (size_t)xi];
                if (L != 0) {
                    int32_t fl = cat(F, L);
                    if (fl < 0) return false;
                    F = fl;
                }
                if (parent[(size_t)d] != d) {
                    int32_t r = find_slow(d);
                    if (r < 0) return false;
                    int32_t f2 = cat(F, fm);
                    if (f2 < 0) return false;
                    F = f2;
                    f = r;
                } else {
                    f = d;
                }
                i++;
            }
            if (i > j) {
                int32_t iF = inv(F), iBk = inv(Bk);
                if (iF < 0 || iBk < 0) return false;
                int32_t t1 = cat(iF, target);
                if (t1 < 0) return false;
                int32_t Wc = cat(t1, iBk);
                if (Wc < 0) return false;
                return coincidence(f, b, Wc);
            }
            while (j >= i) {
                int32_t xj = w[j] ^ 1;
                int32_t d = table[(size_t)b * (size_t)W + (size_t)xj];
                if (d < 0) break;
                int32_t N = lab[(size_t)b * (size_t)W + (size_t)xj];
                int32_t r = find(d);
                if (r < 0) return false;
                if (N != 0) {
                    int32_t iN = inv(N);
                    if (iN < 0) return false;
                    int32_t nb = cat(iN, Bk);
                    if (nb < 0) return false;
                    Bk = nb;
                }
                if (fm != 0) {
                    int32_t ifm = inv(fm);
                    if (ifm < 0) return false;
                    int32_t nb2 = cat(ifm, Bk);
                    if (nb2 < 0) return false;
                    Bk = nb2;
                }
                b = r;
                j--;
            }
            if (j < i) {
                int32_t iF = inv(F), iBk = inv(Bk);
                if (iF < 0 || iBk < 0) return false;
                int32_t t1 = cat(iF, target);
                if (t1 < 0) return false;
                int32_t Wc = cat(t1, iBk);
                if (Wc < 0) return false;
                return coincidence(f, b, Wc);
            }
            if (i == j) {
                int32_t iF = inv(F), iBk = inv(Bk);
                if (iF < 0 || iBk < 0) return false;
                int32_t t1 = cat(iF, target);
                if (t1 < 0) return false;
                int32_t D = cat(t1, iBk);
                if (D < 0) return false;
                int32_t iD = inv(D);
                if (iD < 0) return false;
                int32_t xi = w[i];
                table[(size_t)f * (size_t)W + (size_t)xi] = b;
                lab[(size_t)f * (size_t)W + (size_t)xi] = D;
                table[(size_t)b * (size_t)W + (size_t)(xi ^ 1)] = f;
                lab[(size_t)b * (size_t)W + (size_t)(xi ^ 1)] = iD;
                ded.push_back({f, xi});
                return true;
            }
            if (!fill) return true;
            if (define(f, w[i]) < 0) return false;
            if (!checkTime()) return false;
        }
    };

    auto process = [&]() -> bool {
        do {
            while (!ded.empty()) {
                if (!checkTime()) return false;
                Ded dEntry = ded.back();
                ded.pop_back();
                int32_t x = dEntry.x;
                int32_t c = find(dEntry.c);
                if (c < 0) return false;
                {
                    const int32_t* p = pr.byFirst[(size_t)x].data();
                    for (;;) {
                        int32_t len = *p++;
                        if (len == 0) break;
                        if (parent[(size_t)c] != c) break;
                        if (!scan(c, p, len, false, 0)) return false;
                        p += len;
                    }
                }
                int32_t cr = find(c);
                if (cr < 0) return false;
                int32_t d = table[(size_t)cr * (size_t)W + (size_t)x];
                if (d >= 0) {
                    int32_t dd = find(d);
                    if (dd < 0) return false;
                    const int32_t* p = pr.byFirst[(size_t)(x ^ 1)].data();
                    for (;;) {
                        int32_t len = *p++;
                        if (len == 0) break;
                        if (parent[(size_t)dd] != dd) break;
                        if (!scan(dd, p, len, false, 0)) return false;
                        p += len;
                    }
                }
            }
            for (const auto& sw : subWords) {
                if (!scan(0, subWordData.data() + sw.slice.off, sw.slice.len, false, sw.target)) return false;
            }
        } while (!ded.empty());
        return true;
    };

    for (const auto& sw : subWords) {
        if (!scan(0, subWordData.data() + sw.slice.off, sw.slice.len, true, sw.target)) {
            return set_aug_limit(failStatus, n);
        }
    }
    if (!process()) return set_aug_limit(failStatus, n);

    for (int32_t c = 0; c < n; c++) {
        if (parent[(size_t)c] != c) continue;
        for (int32_t x = 0; x < W && parent[(size_t)c] == c; x++) {
            if (table[(size_t)c * (size_t)W + (size_t)x] < 0) {
                if (define(c, x) < 0) return set_aug_limit(failStatus, n);
                if (!process()) return set_aug_limit(failStatus, n);
            }
            if (!checkTime()) return set_aug_limit(failStatus, n);
        }
    }

    std::vector<int32_t> live;
    std::vector<int32_t> num((size_t)n, -1);
    for (int32_t c = 0; c < n; c++) {
        if (parent[(size_t)c] == c) {
            num[(size_t)c] = (int32_t)live.size();
            live.push_back(c);
        }
    }
    int32_t idx = (int32_t)live.size();
    std::vector<int32_t> T((size_t)idx * (size_t)W, -1);
    std::vector<int32_t> TL((size_t)idx * (size_t)W, 0);
    for (int32_t ci = 0; ci < idx; ci++) {
        int32_t c = live[(size_t)ci];
        for (int32_t x = 0; x < W; x++) {
            int32_t dd = table[(size_t)c * (size_t)W + (size_t)x];
            if (dd < 0) continue;
            int32_t r = find(dd);
            if (r < 0) return set_aug_limit(failStatus, n);
            int32_t L = cat(lab[(size_t)c * (size_t)W + (size_t)x], fm);
            if (L < 0) return set_aug_limit(failStatus, n);
            T[(size_t)ci * (size_t)W + (size_t)x] = num[(size_t)r];
            TL[(size_t)ci * (size_t)W + (size_t)x] = L;
        }
    }

    {
        std::vector<int32_t>().swap(table);
        std::vector<int32_t>().swap(lab);
        std::vector<int32_t>().swap(parent);
        std::vector<int32_t>().swap(mult);
        std::vector<Ded>().swap(ded);
        std::vector<int32_t>().swap(queue);
    }

    std::vector<WordSlice> plainSub;
    plainSub.reserve(subWords.size());
    for (const auto& sw : subWords) plainSub.push_back(sw.slice);
    if (const char* err = verify_table_flat(
            T.data(), idx, W, false, nRels, relOff, relData, plainSub, subWordData)) {
        return set_aug_limit(TC_LIMIT_VERIF, n, err);
    }

    int32_t totalNodesCreated = (int32_t)kind.size();

    std::vector<int32_t> remap(kind.size(), -1);
    remap[0] = 0;
    std::vector<uint8_t> pKind{0};
    std::vector<int32_t> pA{0}, pB{0};
    std::vector<int32_t> dfs;
    for (int32_t root : TL) {
        if (root <= 0 || remap[(size_t)root] >= 0) continue;
        dfs.push_back(root);
        while (!dfs.empty()) {
            int32_t u = dfs.back();
            if (u <= 0 || remap[(size_t)u] >= 0) {
                dfs.pop_back();
                continue;
            }
            uint8_t k = kind[(size_t)u];
            if (k == 1) {
                remap[(size_t)u] = (int32_t)pKind.size();
                pKind.push_back(1);
                pA.push_back(slpA[(size_t)u]);
                pB.push_back(0);
                dfs.pop_back();
                continue;
            }
            int32_t a = slpA[(size_t)u];
            int32_t b = (k == 2) ? slpB[(size_t)u] : 0;
            bool need = false;
            if (a > 0 && remap[(size_t)a] < 0) { dfs.push_back(a); need = true; }
            if (k == 2 && b > 0 && remap[(size_t)b] < 0) { dfs.push_back(b); need = true; }
            if (need) continue;
            remap[(size_t)u] = (int32_t)pKind.size();
            pKind.push_back(k);
            pA.push_back(remap[(size_t)a]);
            pB.push_back(k == 2 ? remap[(size_t)b] : 0);
            dfs.pop_back();
        }
    }
    for (int32_t& l : TL) l = remap[(size_t)l];

    auto st = std::make_unique<AugState>();
    st->W = W;
    st->index = idx;
    st->defined = n;
    st->nodes = totalNodesCreated;
    st->table = std::move(T);
    st->labels = std::move(TL);
    st->live = std::move(live);
    defP.resize((size_t)n);
    defL.resize((size_t)n);
    st->defParent = std::move(defP);
    st->defLetter = std::move(defL);
    st->kind = std::move(pKind);
    st->slpA = std::move(pA);
    st->slpB = std::move(pB);

    size_t pCount = st->kind.size();
    st->lenMemo.assign(pCount, 0.0);
    st->lenDone.assign(pCount, 0);
    st->lenDone[0] = 1;
    st->expState.assign(pCount, 0);
    st->expOff.assign(pCount, 0);
    st->expLen.assign(pCount, 0);
    st->expMaxLen.assign(pCount, 0);

    int32_t handle;
    if (!g_aug_free.empty()) {
        handle = g_aug_free.back();
        g_aug_free.pop_back();
        g_aug_handles[(size_t)handle] = std::move(st);
    } else {
        handle = (int32_t)g_aug_handles.size();
        g_aug_handles.push_back(std::move(st));
    }
    g_aug_last_status = TC_OK;
    g_aug_last_defined = n;
    g_aug_last_msg.clear();
    return handle;
}

EXPORT int32_t tc_aug_index(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->index : 0;
}
EXPORT int32_t tc_aug_defined(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->defined : 0;
}
EXPORT int32_t tc_aug_nodes(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->nodes : 0;
}
EXPORT const int32_t* tc_aug_table_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->table.data() : nullptr;
}
EXPORT const int32_t* tc_aug_labels_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->labels.data() : nullptr;
}
EXPORT const int32_t* tc_aug_live_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->live.data() : nullptr;
}
EXPORT const int32_t* tc_aug_def_parent_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->defParent.data() : nullptr;
}
EXPORT const int32_t* tc_aug_def_letter_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->defLetter.data() : nullptr;
}
EXPORT double tc_aug_length(int32_t h, int32_t node) {
    auto* st = get_aug(h);
    return st ? st->length(node) : 0.0;
}
EXPORT int32_t tc_aug_expand(int32_t h, int32_t node, int32_t maxLength) {
    auto* st = get_aug(h);
    return st ? st->expand(node, maxLength) : -1;
}
EXPORT int32_t tc_aug_trace_word(int32_t h, int32_t c, const int32_t* wPtr, int32_t wLen, int32_t maxLength) {
    auto* st = get_aug(h);
    return st ? st->trace_word(c, wPtr, wLen, maxLength) : -1;
}
EXPORT int32_t tc_aug_trace_end(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->traceEnd : -1;
}
EXPORT const int32_t* tc_aug_word_ptr(int32_t h) {
    auto* st = get_aug(h);
    return st ? st->outWord.data() : nullptr;
}
EXPORT void tc_aug_free(int32_t h) {
    if (h < 0 || h >= (int32_t)g_aug_handles.size()) return;
    if (g_aug_handles[(size_t)h]) {
        g_aug_handles[(size_t)h].reset();
        g_aug_free.push_back(h);
    }
}

// ───────────────────────── Knuth-Bendix Exports ─────────────────────────

EXPORT int32_t kb_create(int32_t m, int32_t maxRules, int32_t maxLen, double maxWork, double deadlineMs) {
    if (m < 0) return -1;
    auto st = std::make_unique<KbState>();
    st->init(m, maxRules, maxLen, maxWork, deadlineMs);
    int32_t h;
    if (!g_kb_free.empty()) {
        h = g_kb_free.back();
        g_kb_free.pop_back();
        g_kb_handles[(size_t)h] = std::move(st);
    } else {
        h = (int32_t)g_kb_handles.size();
        g_kb_handles.push_back(std::move(st));
    }
    return h;
}

EXPORT int32_t kb_add_relator(int32_t h, const int32_t* wPtr, int32_t wLen) {
    auto* st = get_kb(h);
    if (!st) return -1;
    return st->add_relator(wPtr, wLen) ? 0 : -1;
}

EXPORT int32_t kb_equate(int32_t h, const int32_t* uPtr, int32_t uLen, const int32_t* vPtr, int32_t vLen) {
    auto* st = get_kb(h);
    if (!st) return -1;
    return st->equate(uPtr, uLen, vPtr, vLen) ? 0 : -1;
}

EXPORT int32_t kb_complete(int32_t h) {
    auto* st = get_kb(h);
    return st ? st->complete() : -1;
}

EXPORT int32_t kb_reduce(int32_t h, const int32_t* wPtr, int32_t wLen) {
    auto* st = get_kb(h);
    if (!st) return -1;
    if (!st->reduce_into(wPtr, wLen, st->outBuf)) return -1;
    return (int32_t)st->outBuf.size();
}

EXPORT int32_t kb_kills(int32_t h, const int32_t* rPtr, int32_t rLen) {
    auto* st = get_kb(h);
    return st ? st->kills(rPtr, rLen) : -1;
}

EXPORT double kb_work(int32_t h) {
    auto* st = get_kb(h);
    return st ? st->work : 0.0;
}

EXPORT int32_t kb_live(int32_t h) {
    auto* st = get_kb(h);
    return st ? st->live : 0;
}

EXPORT int32_t kb_truncated(int32_t h) {
    auto* st = get_kb(h);
    return (st && st->truncated) ? 1 : 0;
}

EXPORT const int32_t* kb_word_ptr(int32_t h) {
    auto* st = get_kb(h);
    return st ? st->outBuf.data() : nullptr;
}

EXPORT void kb_free(int32_t h) {
    if (h < 0 || h >= (int32_t)g_kb_handles.size()) return;
    if (g_kb_handles[(size_t)h]) {
        g_kb_handles[(size_t)h].reset();
        g_kb_free.push_back(h);
    }
}

EXPORT int32_t kb_prune_relators(
    int32_t m,
    int32_t nRels,
    const int32_t* relOff,
    const int32_t* relData,
    double work,
    double maxMs,
    int32_t maxRules,
    int32_t maxLen
) {
    g_prune_res.count = 0;
    g_prune_res.dropped = 0;
    g_prune_res.status = 0;
    g_prune_res.offsets.clear();
    g_prune_res.data.clear();

    double deadlineMs = (maxMs >= 0.0 && std::isfinite(maxMs)) ? (host_now_ms() + maxMs) : -1.0;

    std::vector<std::vector<int32_t>> list;
    std::unordered_set<std::vector<int32_t>, VecHash> seen;
    std::vector<int32_t> cyc;
    for (int32_t i = 0; i < nRels; i++) {
        int32_t s0 = relOff[i], s1 = relOff[i + 1];
        KbState::cyclic_reduce_into(relData + s0, s1 - s0, cyc);
        if (!cyc.empty() && seen.insert(cyc).second) {
            list.push_back(cyc);
        }
    }
    std::sort(list.begin(), list.end(), [](const auto& a, const auto& b) {
        if (a.size() != b.size()) return a.size() < b.size();
        return KbState::shortlex_less_ptr(a.data(), (int32_t)a.size(), b.data(), (int32_t)b.size());
    });

    int32_t longest = list.empty() ? 0 : (int32_t)list.back().size();
    int32_t ML = maxLen > 0 ? maxLen : std::max<int32_t>(24, 2 * longest);

    KbState S;
    S.init(m, maxRules, ML, work * 0.5, deadlineMs);
    std::vector<std::vector<int32_t>> kept;
    for (const auto& r : list) {
        int32_t k = S.kills(r.data(), (int32_t)r.size());
        if (k < 0) { g_prune_res.status = -1; return -1; }
        if (k > 0) continue;
        kept.push_back(r);
        if (!S.add_relator(r.data(), (int32_t)r.size())) { g_prune_res.status = -1; return -1; }
        if (S.complete() < 0) { g_prune_res.status = -1; return -1; }
    }

    double left = work - std::min(S.work, work * 0.5);
    if (kept.size() <= 250) {
        KbState T;
        for (ptrdiff_t i = (ptrdiff_t)kept.size() - 1; i >= 0 && kept.size() > 1; i--) {
            if (left <= 0.0 || (deadlineMs >= 0.0 && host_now_ms() > deadlineMs)) break;
            T.init(m, maxRules, ML, left / (double)(i + 1), deadlineMs);
            for (ptrdiff_t j = 0; j < (ptrdiff_t)kept.size(); j++) {
                if (j != i && !T.truncated) {
                    if (!T.add_relator(kept[(size_t)j].data(), (int32_t)kept[(size_t)j].size())) {
                        g_prune_res.status = -1;
                        return -1;
                    }
                }
            }
            if (!T.truncated) {
                if (T.complete() < 0) { g_prune_res.status = -1; return -1; }
            }
            left -= T.work;
            int32_t k = T.kills(kept[(size_t)i].data(), (int32_t)kept[(size_t)i].size());
            if (k < 0) { g_prune_res.status = -1; return -1; }
            if (k > 0) kept.erase(kept.begin() + i);
        }
    }

    g_prune_res.count = (int32_t)kept.size();
    g_prune_res.dropped = (int32_t)list.size() - (int32_t)kept.size();
    g_prune_res.offsets.reserve(kept.size() + 1);
    int32_t cur = 0;
    g_prune_res.offsets.push_back(0);
    for (const auto& r : kept) {
        g_prune_res.data.insert(g_prune_res.data.end(), r.begin(), r.end());
        cur += (int32_t)r.size();
        g_prune_res.offsets.push_back(cur);
    }
    return 0;
}

EXPORT int32_t kb_prune_count(void) { return g_prune_res.count; }
EXPORT int32_t kb_prune_dropped(void) { return g_prune_res.dropped; }
EXPORT const int32_t* kb_prune_offsets_ptr(void) { return g_prune_res.offsets.data(); }
EXPORT const int32_t* kb_prune_data_ptr(void) { return g_prune_res.data.data(); }

} // extern "C"
