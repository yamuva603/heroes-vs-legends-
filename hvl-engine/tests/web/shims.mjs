// Minimal browser stand-ins for the Node modules the engine tests import, so
// `node --test` suites can run in a browser on machines without Node.js.
export const registered=[];
export function test(name,options,fn){
    if(typeof options==='function'){fn=options;options={};}
    registered.push({name,fn,skip:options?.skip,file:currentFile.name});
}
export const currentFile={name:''};

class MiniBuffer extends Uint8Array{
    toString(encoding='utf8',start=0,end=this.length){
        const bytes=this.subarray(start,end);
        if(encoding==='ascii'||encoding==='latin1'||encoding==='binary')return String.fromCharCode(...bytes);
        if(encoding==='base64'){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
        return new TextDecoder().decode(bytes);
    }
    readUInt32BE(offset=0){return new DataView(this.buffer,this.byteOffset).getUint32(offset);}
    readUInt16BE(offset=0){return new DataView(this.buffer,this.byteOffset).getUint16(offset);}
    readUInt8(offset=0){return this[offset];}
    equals(other){return this.length===other.length&&this.every((b,i)=>b===other[i]);}
}
globalThis.process??={env:{},argv:[],platform:'browser'};
globalThis.Buffer??={
    from(value,encoding){
        if(typeof value!=='string')return new MiniBuffer(value);
        if(encoding==='base64')return new MiniBuffer([...atob(value)].map(c=>c.charCodeAt(0)));
        if(encoding==='hex')return new MiniBuffer(value.match(/../g)?.map(h=>parseInt(h,16))??[]);
        return new MiniBuffer(new TextEncoder().encode(value));
    },
    alloc:size=>new MiniBuffer(size),
    isBuffer:value=>value instanceof MiniBuffer,
};
const href=file=>file instanceof URL?file.href:String(file);
export function readFileSync(file,encoding){
    const request=new XMLHttpRequest();
    request.open('GET',href(file),false);
    request.overrideMimeType('text/plain; charset=x-user-defined');
    request.send();
    if(request.status!==200)throw Object.assign(Error('ENOENT: '+href(file)),{code:'ENOENT'});
    const text=request.responseText,bytes=new MiniBuffer(text.length);
    for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i)&0xff;
    return encoding?bytes.toString(encoding==='utf-8'?'utf8':encoding):bytes;
}
export async function readFile(file,encoding){
    const response=await fetch(href(file));
    if(!response.ok)throw Object.assign(Error('ENOENT: '+href(file)),{code:'ENOENT'});
    const bytes=new MiniBuffer(await response.arrayBuffer());
    return encoding?bytes.toString(encoding==='utf-8'?'utf8':encoding):bytes;
}
export function existsSync(file){
    try{readFileSync(file);return true;}catch{return false;}
}

class AssertionError extends Error{constructor(message){super(message);this.name='AssertionError';}}
const show=value=>{try{return JSON.stringify(value)?.slice(0,300);}catch{return String(value);}};
function deepEqual(a,b){
    if(Object.is(a,b))return true;
    if(typeof a!=='object'||typeof b!=='object'||!a||!b)return false;
    if(Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
    if(a instanceof Map||a instanceof Set)return deepEqual([...a],[...b]);
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&deepEqual(a[key],b[key]));
}
function matches(error,expected){
    if(expected===undefined)return true;
    if(expected instanceof RegExp)return expected.test(error?.message??String(error));
    if(typeof expected==='function')return expected.prototype&&error instanceof expected||expected(error)===true;
    if(typeof expected==='object')return Object.entries(expected).every(([key,value])=>
        value instanceof RegExp?value.test(error?.[key]):deepEqual(error?.[key],value));
    return true;
}
export function assert(value,message){if(!value)throw new AssertionError(message??'Expected truthy, got '+show(value));}
assert.ok=assert;
assert.equal=(a,b,message)=>{if(!Object.is(a,b))throw new AssertionError(message??show(a)+' !== '+show(b));};
assert.notEqual=(a,b,message)=>{if(Object.is(a,b))throw new AssertionError(message??show(a)+' === '+show(b));};
assert.deepEqual=(a,b,message)=>{if(!deepEqual(a,b))throw new AssertionError(message??show(a)+' not deep-equal '+show(b));};
assert.notDeepEqual=(a,b,message)=>{if(deepEqual(a,b))throw new AssertionError(message??show(a)+' deep-equals '+show(b));};
assert.match=(text,pattern,message)=>{if(!pattern.test(text))throw new AssertionError(message??show(text)+' does not match '+pattern);};
assert.fail=message=>{throw new AssertionError(message??'Failed');};
assert.throws=(fn,expected,message)=>{
    try{fn();}catch(error){if(!matches(error,expected))throw new AssertionError(message??'Wrong error: '+error?.message);return;}
    throw new AssertionError(typeof expected==='string'?expected:message??'Expected function to throw');
};
assert.doesNotThrow=(fn,message)=>{try{fn();}catch(error){throw new AssertionError((typeof message==='string'?message+': ':'')+error?.message);}};
assert.strictEqual=assert.equal;assert.deepStrictEqual=assert.deepEqual;
assert.notStrictEqual=assert.notEqual;assert.notDeepStrictEqual=assert.notDeepEqual;
