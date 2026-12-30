const assetFields=new Set(['image','src','portrait','selectionArt','fontAsset']);
const refPrefix='asset:';
// Filled only by pack-offline for files sharing one embedded payload.
const packagedSources=new Map();

export function assetReferences(value,path=[],refs=[]){
    if(!value||typeof value!=='object')return refs;
    for(const [key,item] of Object.entries(value)){
        if(path.length===0&&key==='assets')continue;
        if(assetFields.has(key)&&typeof item==='string')refs.push({owner:value,key,source:item,path:[...path,key].join('.')});
        else if(item&&typeof item==='object')assetReferences(item,[...path,key],refs);
    }
    return refs;
}

export function resolveAsset(project,reference,embedded={}){
    if(!reference)return null;
    const id=reference.startsWith(refPrefix)?reference.slice(refPrefix.length):null;
    const asset=id===null?null:Object.hasOwn(project.assets??{},id)?project.assets[id]:null;
    const source=id===null?reference:asset?.source;
    if(!source||!Object.hasOwn(embedded,source))return source;
    const value=embedded[source];
    if(typeof value!=='string'||!value.startsWith('embedded:'))return value;
    // The offline packer always points directly at the first copy.
    const key=value.slice(9);
    return Object.hasOwn(embedded,key)&&embedded[key]?.startsWith('data:')?embedded[key]:null;
}

export function validateAssets(project){
    const assets=project.assets;
    if(assets!==undefined&&(!assets||typeof assets!=='object'||Array.isArray(assets)))throw Error('Assets must be an object keyed by ID');
    for(const [id,record] of Object.entries(assets??{})){
        if(!/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(id)||!record||typeof record.source!=='string'||
            !record.source||record.source.startsWith(refPrefix))throw Error('Invalid asset '+id);
    }
    return project;
}

export function auditAssets(project){
    const refs=assetReferences(project),used=new Set(),bySource=new Map(),missing=[];
    for(const {source,path} of refs){
        if(source.startsWith(refPrefix)){
            used.add(source.slice(refPrefix.length));
            if(!resolveAsset(project,source))missing.push({source,path});
        }
    }
    for(const [id,{source}] of Object.entries(project.assets??{})){
        if(!bySource.has(source))bySource.set(source,[]);
        bySource.get(source).push(id);
    }
    return {references:refs.map(({source,path})=>({source,path})),missing,
        unused:Object.keys(project.assets??{}).filter(id=>!used.has(id)),
        duplicates:[...bySource.values()].filter(ids=>ids.length>1)};
}

export function renameAsset(project,oldId,newId){
    const next=structuredClone(project);
    if(!Object.hasOwn(next.assets??{},oldId)||Object.hasOwn(next.assets,newId))throw Error('Choose an existing asset and an unused ID');
    Object.defineProperty(next.assets,newId,{value:next.assets[oldId],enumerable:true,writable:true,configurable:true});
    delete next.assets[oldId];
    for(const ref of assetReferences(next))if(ref.source===refPrefix+oldId)ref.owner[ref.key]=refPrefix+newId;
    return validateAssets(next);
}

export async function portablePackage(project,type,value,read){
    const data=structuredClone(value),assets=Object.create(null),seen=new Map();
    if(type==='project')delete data.assets;
    for(const ref of assetReferences(data)){
        const original=resolveAsset(project,ref.source);
        const source=packagedSources.get(original)??original;
        if(!source)throw Error('Missing '+ref.source+' at '+ref.path);
        if(!seen.has(source)){
            const id='embedded-'+(seen.size+1);
            const content=source.startsWith('data:')?source:await read(source);
            if(typeof content!=='string'||!content.startsWith('data:'))throw Error('Could not embed '+source);
            assets[id]={source:content};
            seen.set(source,id);
        }
        ref.owner[ref.key]=refPrefix+seen.get(source);
    }
    return {schemaVersion:1,type,data,assets};
}

export function mergePackageAssets(target,pack){
    const assets=pack.assets??{};
    validateAssets({assets});
    const data=structuredClone(pack.data),records={...target.assets};
    const ids=new Map();
    for(const [id,record] of Object.entries(assets)){
        let unique=id;
        for(let n=2;Object.hasOwn(records,unique)&&records[unique].source!==record.source;n++){
            const suffix='-'+n;
            unique=id.slice(0,80-suffix.length)+suffix;
        }
        Object.defineProperty(records,unique,{value:record,enumerable:true,writable:true,configurable:true});
        ids.set(id,unique);
    }
    for(const ref of assetReferences(data)){
        const id=ids.get(ref.source.slice(refPrefix.length));
        if(ref.source.startsWith(refPrefix)&&id)ref.owner[ref.key]=refPrefix+id;
    }
    target.assets=records;
    return data;
}
