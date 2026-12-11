import {collection,query,where,orderBy,limit,startAfter,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import {db,app} from './firebase.js';
import {dayKey} from './queue-engine.js';
import {reportDates} from './analytics-engine.js?v=3.1.0';
// Explicit bounded reports. No silent truncation, no patient names in retained analytics data.
export async function loadAnalytics(hid,end,days,progress=()=>{},cancelled=()=>false,options={advanced:true,managed:false}){
 if(options.advanced&&options.managed){
  const {getFunctions,httpsCallable}=await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-functions.js');
  if(cancelled())throw Error('Report cancelled.');progress('Generating verified managed-service report…');
  const response=await httpsCallable(getFunctions(app,'us-central1'),'commercialAnalytics')({hospitalId:hid,end,days});
  if(cancelled())throw Error('Report cancelled.');return response.data;
 }
 const dates=reportDates(end,days);
 if(end>dayKey())throw Error('Choose today or an earlier report date.');
 let count=0,requests=0,failure=null;
 const check=()=>{if(failure)throw failure;if(cancelled())throw Error('Report cancelled.');};
 // Stop scheduling on the first failure. Already-started Firestore reads drain before
 // rejection; no partial report, background pagination or misleading progress survives.
 const guarded=async work=>{
  try{check();return await work();}
  catch(error){failure??=error instanceof Error?error:Error(String(error));throw failure;}
 };
 const join=async tasks=>{
  const settled=await Promise.allSettled(tasks);
  check();
  return settled.map(result=>{if(result.status==='rejected')throw result.reason;return result.value;});
 };
 const fetchPage=q=>guarded(async()=>{
  if(requests>=500)throw Error('Report exceeds the query limit. Choose a shorter period.');
  requests++;
  const result=await getDocsFromServer(q);
  check();return result;
 });
 const read=async (coll,clauses,project)=>{
  const out=[];let cursor=null;
  do{
   const snap=await fetchPage(query(coll,...clauses,...(cursor?[startAfter(cursor)]:[]),limit(100)));
   for(const d of snap.docs){if(++count>10000)throw Error('Report exceeds 10,000 records. Choose a shorter period.');out.push(project(d.data()));}
   cursor=snap.size===100?snap.docs.at(-1):null;
  }while(cursor);
  return out;
 };
 const root=['hospitals',hid];
 const from=new Date(dates[0]+'T00:00:00+05:00'),until=new Date(+new Date(end+'T00:00:00+05:00')+86400000);
 // Reserve one read lane for optional feedback. The metadata reads overlap with it.
 // Each archive worker reads its own pages in cursor order; at most four network
 // requests per report are active (three archive workers + feedback, or four basic).
 const archives=guarded(async()=>{
  const [depts,dayDocs]=await join([
   fetchPage(query(collection(db,...root,'queues'))),
   fetchPage(query(collection(db,...root,'history'),where('dayKey','>=',dates[0]),where('dayKey','<=',end),orderBy('dayKey')))
  ]);
  const total=dayDocs.docs.length*depts.docs.length;
  // Every department/date combination requires at least one query. Bound the work
  // before allocating the results, while retaining the exact shared request limit.
  if(total>500-requests)throw Error('Report exceeds the query limit. Choose a shorter period.');
  const groups=new Array(total);let next=0,finished=0,tickets=0;
  const worker=()=>guarded(async()=>{
   while(next<total){
    check();const index=next++,d=dayDocs.docs[Math.floor(index/depts.docs.length)],dept=depts.docs[index%depts.docs.length];
    const items=await read(collection(db,...root,'history',d.id,'departments',dept.id,'records'),[orderBy('issuedAt')],t=>({dayKey:t.dayKey,queueId:t.serviceQueueId||t.queueId,queueName:t.serviceQueueName||t.queueName,doctorId:t.doctorId,doctorName:t.doctorName,status:t.status,recallCount:t.recallCount,issuedAt:t.issuedAt,calledAt:t.calledAt,finishedAt:t.finishedAt}));
    check();groups[index]=items;finished++;tickets+=items.length;
    progress('Loaded '+finished+' of '+total+' department archives · '+tickets+' tickets');
   }
  });
  await join(Array.from({length:Math.min(options.advanced?3:4,total)},worker));
  // Stable date/department/page order regardless of network completion order.
  return groups.flat();
 });
 const feedbackTask=options.advanced?guarded(()=>read(collection(db,...root,'feedback'),[where('createdAt','>=',from),where('createdAt','<',until),orderBy('createdAt')],f=>({rating:f.rating,day:dayKey(f.createdAt.toDate())}))):Promise.resolve([]);
 const [records,feedback]=await join([archives,feedbackTask]);
 return {dates,records,feedback};
}
