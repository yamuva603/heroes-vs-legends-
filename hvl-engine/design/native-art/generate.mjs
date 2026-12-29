import {compile} from '../roster-showcase/compile.mjs';
import {pack} from './pack.mjs';
const {data}=compile({bodies:true});
for(const [key,fighter] of Object.entries(data))pack(key,fighter.clips);
