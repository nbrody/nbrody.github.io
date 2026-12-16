/** One cancellable worker per independent stream (selection or map). */
export function experimentClient() {
    let worker, resolve;
    function cancel() {
        worker?.terminate();
        worker=null;
        resolve?.({stale:true});
        resolve=null;
    }
    function request(data) {
        if (resolve) cancel();
        return new Promise(done=>{
            try {
                worker ??= new Worker(new URL('./experimentWorker.js',import.meta.url),{type:'module'});
                resolve=done;
                worker.onmessage=e=>{ resolve=null; done(e.data); };
                worker.onerror=e=>{ resolve=null; cancel(); done({error:e.message || 'Cannot start the calculation worker.'}); };
                worker.postMessage(data);
            } catch (e) { resolve=null; cancel(); done({error:e.message}); }
        });
    }
    return {request,cancel};
}
