import { useEffect,useState } from 'react';
import {invoke,router} from '@forge/bridge';
import Button from '@atlaskit/button/default/button';

export async function call<T extends object>(name:string,payload:Record<string,unknown>={}):Promise<T>{
  const result=await invoke<T>(name,payload);
  return 'body' in result ? result.body : result;
}
type Issue={id:string;status:string;url:string;excerpt:string;blocker:boolean;done:boolean;links:string[]};
export type PreviewData={hash:string;data:{name:string;issues:Issue[];missingSources:string[];retrievedAt:string}};
export function Preview({releaseId}:{releaseId:string}){
  const [result,set]=useState<PreviewData|{error:string}>();
  const [retry,refresh]=useState(0);
  useEffect(()=>{
    let active=true;
    set(undefined);
    call<PreviewData|{error:string}>('previewRelease',{releaseId}).then(r=>{if(active)set(r);})
      .catch(()=>{if(active)set({error:'Could not load the release.'});});
    return ()=>{active=false;};
  },[releaseId,retry]);
  if(!result)return <p role="status">Checking visible issues…</p>;
  if('error' in result)return <p role="alert">{result.error} <Button onClick={()=>refresh(retry+1)}>Retry</Button></p>;
  const {issues,missingSources,retrievedAt}=result.data;
  return <article>
    <p>{issues.filter(i=>i.done).length} of {issues.length} visible issues complete · {issues.filter(i=>i.blocker&&!i.done).length} open blockers</p>
    <small>Retrieved {new Date(retrievedAt).toLocaleString()} · Up to 12 issues and 360 characters per excerpt</small>
    {missingSources.map(m=><p key={m}>{m}</p>)}
    {issues.map(i=><div className="issue" key={i.id}>
      <Button onClick={()=>router.open(i.url)}>{i.id}</Button> {i.status} {i.blocker && ' · Blocker'}
      <p>{i.excerpt}</p>{i.links.length>0 && <small>Linked to {i.links.join(', ')}</small>}
    </div>)}
  </article>;
}
