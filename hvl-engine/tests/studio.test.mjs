import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assetReferences,auditAssets,mergePackageAssets,portablePackage,renameAsset,resolveAsset} from '../core/assets.mjs';
import {animationRequirements,createFighterTemplate,qualityReport} from '../core/content-tools.mjs';
import {createMatch,validate} from '../core/engine.mjs';
import {startSession,recordTick,replaySession} from '../core/diagnostics.mjs';

const baseline=JSON.parse(readFileSync(new URL('../project.json',import.meta.url)));

test('asset rename updates frames, layers and cues while replacement preserves references',()=>{
    const project={assets:{atlas:{source:'a.png'},copy:{source:'a.png'}},
        characters:[{animations:{idle:{frames:[{image:'asset:atlas',layers:[{image:'asset:atlas'}]}]}}}],
        audio:{events:{hit:{src:'asset:old'}}}};
    const next=renameAsset(project,'atlas','main');
    assert.deepEqual(assetReferences(next).map(ref=>ref.source),['asset:main','asset:main','asset:old']);
    assert.deepEqual(auditAssets(next).duplicates,[['copy','main']]);
    assert.deepEqual(auditAssets(next).unused,['copy']);
    assert.equal(auditAssets(next).missing[0].source,'asset:old');
    next.assets.main.source='b.png';
    assert.equal(resolveAsset(next,'asset:main'),'b.png');
    assert.equal(resolveAsset(project,'asset:atlas'),'a.png');
});

test('portable project deduplicates bytes and merges without overwriting conflicting assets',async()=>{
    const config=structuredClone(baseline),read=[];
    const pack=await portablePackage(config,'project',config,async path=>{
        read.push(path);return 'data:image/png;base64,'+Buffer.from(path).toString('base64');
    });
    assert.equal(read.length,new Set(assetReferences(config).map(ref=>ref.source)).size);
    const staging={assets:{'embedded-1':{source:'kept.png'}}};
    const restored=mergePackageAssets(staging,JSON.parse(JSON.stringify(pack)));
    restored.assets=staging.assets;
    assert.equal(staging.assets['embedded-1'].source,'kept.png');
    assert(assetReferences(restored).every(ref=>resolveAsset(restored,ref.source)?.startsWith('data:')));
    assert.doesNotThrow(()=>createMatch(restored));
});

test('new moves appear in artwork requirements and all templates validate',()=>{
    const project=structuredClone(baseline),fighter=project.characters[0];
    fighter.moves.newMove={...fighter.moves.lp};
    const row=animationRequirements(project,fighter).find(row=>row.animation==='newMove');
    assert.equal(row.missing,true);
    assert.deepEqual(row.links,[{move:'newMove'}]);
    assert(qualityReport(project).warnings.some(warning=>warning.includes('newMove')));
    for(const type of ['balanced','heavy','aerial','projectile','grappler','flight','nonhuman']){
        const template=createFighterTemplate(project,type);
        assert.doesNotThrow(()=>validate({...project,characters:[...project.characters,template]}));
    }
});

test('checksum detects altered session metadata and earlier 003 sessions remain playable',()=>{
    const match=createMatch(baseline),session=startSession(baseline,{},match.state);
    match.step({right:true});recordTick(session,match,[{right:true},{}],[]);
    assert.match(session.ticks[0].checksum,/^[a-f0-9]{8}$/);
    const tampered=structuredClone(session);tampered.ticks[0].checksum='00000000';
    assert.throws(()=>replaySession(tampered).step(),/diverged/);
    delete session.ticks[0].checksum;
    assert.doesNotThrow(()=>replaySession(session).step());
});
