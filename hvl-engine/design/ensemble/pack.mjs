// Wrap only the offline build. Production modules and Studio saves stay intact.
export function isolate(imports,mod,filters){
    imports['review/filters']=mod(filters);
    for(const [name,create,wrap] of [['fx','createFx','steadyFx'],['body-motion','createBodyMotion','steadyMotion']]){
        const key='hvl/core/'+name+'.mjs';
        imports['review/'+name]=imports[key];
        imports[key]=mod(`export * from 'review/${name}';
            import {${create} as make} from 'review/${name}';
            import {${wrap}} from 'review/filters';
            export const ${create}=(...args)=>${wrap}(make(...args));`);
    }
    // The standalone trial uses bundled project data and its own temporary
    // project saves. Other keys, including player controls, remain available.
    const app=Buffer.from(imports['hvl/app.mjs'].split(',')[1],'base64').toString();
    imports['hvl/app.mjs']=mod(`const trialSaves=new Map();
        const localStorage={
            getItem:k=>k.startsWith('hvl-engine-')?trialSaves.get(k)??null:globalThis.localStorage.getItem(k),
            setItem:(k,v)=>k.startsWith('hvl-engine-')?trialSaves.set(k,v):globalThis.localStorage.setItem(k,v)
        };\n`+app);
}
