/**
 * Looks of the coastal California street and hillside trees, shared by Santa Barbara and Isla Vista.
 * Slots without a local use are reused, matching devTools/geodata/cities/santaBarbara.py:
 * maple = Ficus, redwood = star pine, conifer = Italian cypress, birch = queen palm, pine = Italian stone pine.
 */
export default {
    broadleaf: { leaf: '#587040', dark: '#33482a' },
    oak: { leaf: '#4a5c34', dark: '#263519', crown: [.16, 1.05] },
    maple: { habit: 'round', crown: [.24, .86], leaf: '#436134', dark: '#22381d', bark: '#8b8578', cards: 210, shape: 'leaf' },
    redwood: { habit: 'cone', crown: [.12, .36], leaf: '#41613f', dark: '#26402a', bark: '#6f6154', cards: 190, shape: 'needle', trunk: 1 },
    conifer: { habit: 'round', crown: [.03, .17], leaf: '#3d5535', dark: '#22351f', bark: '#6b5a48', cards: 150, shape: 'needle' },
    cypress: { leaf: '#40573a', dark: '#24361f' },
    eucalyptus: { leaf: '#71815f', dark: '#46563d', bark: '#c4b6a2', crown: [.3, .48] },
    palmFan: { crown: [.92, .16], leaf: '#66783c', dark: '#3f4c26', bark: '#8f7f6b', trunk: .52 },
    palmDate: { crown: [.62, .95], leaf: '#5f7440', dark: '#3b4b28', bark: '#75644c', trunk: 3.4 },
    birch: { habit: 'palm', crown: [.74, .5], leaf: '#6c8544', dark: '#43572c', bark: '#a59b8b', trunk: 1.15 },
    pine: { habit: 'flat', crown: [.5, .92], leaf: '#4d6a3a', dark: '#2a4021', bark: '#7a5842', cards: 210, shape: 'needle', trunk: 1.5 },
    shrub: { leaf: '#6f7a54', dark: '#48523a' },
    willow: { leaf: '#75874f', dark: '#4a5a35' },
    sycamore: { leaf: '#6f8b45', dark: '#43592c', bark: '#cfc6b4' },
    jacaranda: { leaf: '#9a92ba', dark: '#6d7484' },
    olive: { leaf: '#87936f', dark: '#5b664b' },
};
