// Each accepted inequality has a before and after frame. Pruning and
// pairing passes come directly from the algorithm, including restarts.
export function frames(trace) {
    const result=[];
    let center, active=[];
    for (const step of trace.steps) {
        const {phase,point,partners}=step;
        if (phase==='start') center=point;
        const last=step.active.at(-1);
        if (['seed','closure','completion'].includes(phase)) {
            result.push({phase:'orbit',active,center,point,last});
            result.push({phase:'bisect',active,center,point,last});
        }
        result.push({phase,active:step.active,center,last,partners,removed:active.length-step.active.length});
        active=step.active;
    }
    return result;
}
