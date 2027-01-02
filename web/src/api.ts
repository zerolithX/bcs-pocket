// Local offline port of the Space server actions (same logic, same shapes).
// Data: question tuples compiled INTO the JS bundle (zero fetch at runtime —
// fetch() of a 12MB file:// asset hangs/fails in Android WebView, which left
// v2.1 stuck on "Loading questions…"). User data: localStorage + memory fallback.
import ROWS_JSON from "../questions.json";
type Segment = "bcs" | "bank" | "grade" | "grade1213" | "grade1420";
interface Question { id:number; segment:Segment; subject:string; chapter:string; q:string; options:string[]; answer:number; hint:string; tag:string; exam:string; post:string; year:number|null; grade:number|null; }
type Row = [number,string,string,string,string,string[],number,string,string,string,string,number|null,number|null];

let QUESTIONS: Question[] = [];
let BY_ID = new Map<number, Question>();
let loaded = false;
function load(): Promise<void> {
  if (!loaded) {
    const rows = ROWS_JSON as unknown as Row[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return Promise.reject(new Error("Question data missing from app bundle."));
    }
    QUESTIONS = rows.map(r => ({ id:r[0], segment:r[1] as Segment, subject:r[2], chapter:r[3], q:r[4], options:r[5], answer:r[6], hint:r[7], tag:r[8], exam:r[9], post:r[10], year:r[11], grade:r[12] }));
    BY_ID = new Map(QUESTIONS.map(q => [q.id, q]));
    loaded = true;
  }
  return Promise.resolve();
}

const SEGMENTS: {key:Segment;label:string;sublabel:string}[] = [
  { key:"bcs", label:"BCS", sublabel:"10th–50th BCS preliminary" },
  { key:"bank", label:"Bank", sublabel:"Bangladesh Bank · combined · private banks" },
  { key:"grade", label:"Other Grade 9/10", sublabel:"Govt & autonomous posts · Grade 9, 10, 11" },
  { key:"grade1213", label:"Govt Grade 12-13", sublabel:"Primary teacher · computer operator · Grade 12–13" },
  { key:"grade1420", label:"Govt Grade 14-20", sublabel:"Office assistant · MLSS · driver · Grade 14–20" },
];
const SUBJECT_ORDER = ["বাংলা ভাষা ও সাহিত্য","বাংলা","English Language & Literature","English","বাংলাদেশ বিষয়াবলি","আন্তর্জাতিক বিষয়াবলি","সাধারণ জ্ঞান","ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা","সাধারণ বিজ্ঞান","কম্পিউটার ও তথ্যপ্রযুক্তি","ICT/Computer","গাণিতিক যুক্তি","Analytical/IQ","Finance & Banking","মানসিক দক্ষতা","নৈতিকতা, মূল্যবোধ ও সুশাসন","Other"];
const MIXED52_SUBJECTS = ["বাংলা ভাষা ও সাহিত্য","English Language & Literature","বাংলাদেশ বিষয়াবলি","আন্তর্জাতিক বিষয়াবলি","গাণিতিক যুক্তি"];

function examNumber(exam:string){ const m=exam.match(/^(\d+)/); return m?Number(m[1]):999; }
function shuffle<T>(arr:T[]):T[]{ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=a[i] as T; a[i]=a[j] as T; a[j]=t; } return a; }
function examSetKey(q:Question){ return q.segment==="bcs" ? `bcs|${q.exam}` : `${q.segment}|${q.exam}|${q.post}|${q.year ?? ""}`; }
function setLabel(pool:Question[]){
  const counts=new Map<string,number>();
  for(const q of pool){ const clean=q.tag.replace(/\s\+\d+$/,""); counts.set(clean,(counts.get(clean)??0)+1); }
  let best=pool[0]?.tag??""; let bestCount=-1;
  for(const [tag,count] of counts){ if(count>bestCount){ best=tag; bestCount=count; } }
  return best;
}
function toTestQuestion(q:Question, shuffleOptions:boolean){
  const indexed=q.options.map((text,i)=>({text,correct:i===q.answer}));
  const ordered=shuffleOptions?shuffle(indexed):indexed;
  return { id:q.id, segment:q.segment as string, exam:q.exam, subject:q.subject, chapter:q.chapter, q:q.q,
    options:ordered.map(o=>o.text), correctIndex:ordered.findIndex(o=>o.correct), hint:q.hint, tag:q.tag, grade:q.grade };
}
function dedupeQ(pool:Question[]):Question[]{ const seen=new Set<string>(); return pool.filter(q=>{ const k=q.q.trim().toLowerCase(); if(seen.has(k)) return false; seen.add(k); return true; }); }
function inSegment(segment:Segment, grade:number){ return QUESTIONS.filter(q=>q.segment===segment && (grade===0||q.grade===grade)); }
function subjectCounts(pool:Question[]){
  const counts=new Map<string,number>(); const chapters=new Map<string,Set<string>>();
  for(const q of pool){ counts.set(q.subject,(counts.get(q.subject)??0)+1);
    if(!chapters.has(q.subject)) chapters.set(q.subject,new Set());
    if(q.chapter) chapters.get(q.subject)?.add(q.chapter); }
  return SUBJECT_ORDER.filter(s=>counts.has(s)).map(s=>({name:s,count:counts.get(s)??0,chapterCount:chapters.get(s)?.size??0}));
}
function examSets(pool:Question[]){
  const groups=new Map<string,Question[]>();
  for(const q of pool){ const key=examSetKey(q); const g=groups.get(key); if(g) g.push(q); else groups.set(key,[q]); }
  return [...groups.entries()].map(([key,group])=>({key,label:setLabel(group),count:group.length,year:group[0]?.year??null,grade:group[0]?.grade??null}))
    .sort((a,b)=>{ const seg=a.key.split("|")[0]; if(seg==="bcs") return examNumber(a.label)-examNumber(b.label);
      const ya=a.year??-1, yb=b.year??-1; return yb-ya || b.count-a.count || a.label.localeCompare(b.label); });
}

// ---- local user store ----
interface Session { id:number; mode:string; segment:string; subject:string; chapter:string; exam:string; total:number; correct:number; wrong:number; skipped:number; score:number; timeTakenSec:number; totalTimeSec:number; createdAt:string; answers:{questionId:number;chosenText:string|null}[]; }
interface Store { sessions:Session[]; wrong:{questionId:number;timesWrong:number;lastWrongAt:number}[]; activity:{day:string;questionsAnswered:number;sessions:number}[]; nextId:number; }
const KEY="bcs-pocket-store-v1";
let memoryStore: Store | null = null;
function readStore():Store{
  if (memoryStore) return memoryStore;
  try{ const raw=localStorage.getItem(KEY); if(raw) { memoryStore = JSON.parse(raw) as Store; return memoryStore; } }catch{}
  memoryStore = { sessions:[], wrong:[], activity:[], nextId:1 };
  return memoryStore;
}
function writeStore(s:Store){ memoryStore = s; try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch{} }
function toSessionRow(r:Session){ const {answers:_a, ...rest}=r; return rest; }

export const api = {
  async getHome(args:{today:string}){
    await load();
    const store=readStore();
    const allSessions=store.sessions, wrongRows=store.wrong, activityRows=store.activity;
    const covered=new Set(allSessions.flatMap(s=>s.answers).filter(a=>a.chosenText!==null).map(a=>a.questionId)).size;
    const answered=allSessions.reduce((s,r)=>s+r.correct+r.wrong,0);
    const correct=allSessions.reduce((s,r)=>s+r.correct,0);
    const activeDays=new Set(activityRows.map(r=>r.day));
    const dayKey=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const cursor=new Date(`${args.today}T12:00:00`);
    if(!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate()-1);
    let streak=0; while(activeDays.has(dayKey(cursor))){ streak+=1; cursor.setDate(cursor.getDate()-1); }
    const recent=[...allSessions].sort((a,b)=>b.id-a.id).slice(0,5).map(toSessionRow);
    const wrongBySegment=new Map<string,number>();
    for(const r of wrongRows){ const seg=BY_ID.get(r.questionId)?.segment??"bcs"; wrongBySegment.set(seg,(wrongBySegment.get(seg)??0)+1); }
    return {
      totalQuestions: QUESTIONS.length,
      segments: SEGMENTS.map(seg=>{
        const pool=inSegment(seg.key,0);
        const gradeCounts=new Map<number,number>();
        for(const q of pool){ if(q.grade!==null) gradeCounts.set(q.grade,(gradeCounts.get(q.grade)??0)+1); }
        return { key:seg.key as string, label:seg.label, sublabel:seg.sublabel, count:pool.length,
          subjects:subjectCounts(pool), examSets:examSets(pool),
          grades:[...gradeCounts.entries()].map(([grade,count])=>({grade,count,subjects:subjectCounts(pool.filter(q=>q.grade===grade))})).sort((a,b)=>a.grade-b.grade),
          wrongCount:wrongBySegment.get(seg.key)??0,
          sessions:allSessions.filter(s=>(s.segment||"bcs")===seg.key).length };
      }),
      progress:{ sessions:allSessions.length, answered, correct,
        accuracy:answered>0?Math.round((correct/answered)*100):0, streak,
        practicedToday:activeDays.has(args.today), wrongCount:wrongRows.length, covered,
        weekDays:(()=>{ let days=0; const c=new Date(`${args.today}T12:00:00`);
          for(let i=0;i<7;i++){ if(activeDays.has(dayKey(c))) days+=1; c.setDate(c.getDate()-1); } return days; })() },
      recent,
    };
  },
  async getChapters(args:{subject:string;segment:Segment}){
    await load();
    const counts=new Map<string,number>();
    for(const q of QUESTIONS){ if(q.segment===args.segment && q.subject===args.subject && q.chapter) counts.set(q.chapter,(counts.get(q.chapter)??0)+1); }
    const chapters=[...counts.entries()].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
    return { subject:args.subject, total:chapters.reduce((s,c)=>s+c.count,0), chapters };
  },
  async startPractice(args:{mode:"chapter"|"subject"|"year"|"mixed52"|"wrong";segment:Segment;grade:number;subject:string;chapter:string;exam:string;examSet:string;count:number}){
    await load();
    const segLabel=SEGMENTS.find(s=>s.key===args.segment)?.label??args.segment;
    if(args.mode==="year"){
      const pool=args.examSet?QUESTIONS.filter(q=>examSetKey(q)===args.examSet)
        :QUESTIONS.filter(q=>q.segment===args.segment && q.exam===args.exam);
      if(pool.length===0) throw new Error("No questions found for this exam set.");
      const label=setLabel(pool);
      return { title:`${label} — Full Set`, subtitle:`${segLabel} · ${pool.length} questions · original order · options shuffled`,
        questions:pool.map(q=>toTestQuestion(q,true)) };
    }
    if(args.mode==="mixed52"){
      const perSubject=Math.max(1,Math.floor(args.count/MIXED52_SUBJECTS.length));
      const picked:Question[]=[];
      for(const s of MIXED52_SUBJECTS) picked.push(...dedupeQ(shuffle(QUESTIONS.filter(q=>q.segment==="bcs"&&q.subject===s))).slice(0,perSubject));
      return { title:"Mixed Quiz — 52nd Pattern", subtitle:`${perSubject} each: বাংলা · English · বাংলাদেশ · আন্তর্জাতিক · গণিত`,
        questions:shuffle(picked).map(q=>toTestQuestion(q,true)) };
    }
    if(args.mode==="wrong"){
      const store=readStore();
      const pool=store.wrong.map(r=>BY_ID.get(r.questionId)).filter((q):q is Question=>q!==undefined&&q.segment===args.segment);
      if(pool.length===0) throw new Error(`Your ${segLabel} wrong notebook is empty. Nothing to practice yet.`);
      return { title:`${segLabel} Wrong Notebook Practice`, subtitle:`${Math.min(args.count,pool.length)} questions from your ${segLabel} mistakes`,
        questions:dedupeQ(shuffle(pool)).slice(0,args.count).map(q=>toTestQuestion(q,true)) };
    }
    const base=inSegment(args.segment,args.grade);
    const pool=base.filter(q=>(args.subject===""||q.subject===args.subject)&&(args.mode==="subject"||q.chapter===args.chapter));
    if(pool.length===0) throw new Error("No questions found for this topic.");
    let picked=dedupeQ(shuffle(pool)).slice(0,args.count);
    let toppedUp=0;
    if(args.mode==="chapter"&&picked.length<args.count){
      const pickedText=new Set(picked.map(q=>q.q.trim().toLowerCase())); const rest=dedupeQ(shuffle(base.filter(q=>q.subject===args.subject&&q.chapter!==args.chapter&&!pickedText.has(q.q.trim().toLowerCase())))).slice(0,args.count-picked.length);
      toppedUp=rest.length; picked=shuffle([...picked,...rest]);
    }
    const gradeNote=args.grade>0?` · Grade ${args.grade} only`:"";
    return { title:args.mode==="chapter"?args.chapter:args.subject||`${segLabel} — All Subjects`,
      subtitle:args.mode==="subject"?`${segLabel}${gradeNote} · shuffled · ${pool.length.toLocaleString("en-US")} in bank`
        :toppedUp>0?`${args.subject} · topic has ${pool.length} in bank, +${toppedUp} from same subject`
        :`${args.subject} · ${pool.length} in bank`,
      questions:picked.map(q=>toTestQuestion(q,true)) };
  },
  submitSessionSync(args:{mode:string;segment:Segment;subject:string;chapter:string;exam:string;timeTakenSec:number;totalTimeSec:number;today:string;results:{questionId:number;chosenText:string|null}[]}){
    void load(); // synchronous bundle load; safe to call from pagehide
    let correct=0,wrong=0,skipped=0;
    const wrongIds:number[]=[],correctIds:number[]=[];
    const segmentsSeen=new Set<string>();
    for(const r of args.results){
      const q=BY_ID.get(r.questionId); if(!q) continue;
      segmentsSeen.add(q.segment);
      if(r.chosenText===null) skipped+=1;
      else if(r.chosenText===q.options[q.answer]){ correct+=1; correctIds.push(q.id); }
      else { wrong+=1; wrongIds.push(q.id); }
    }
    const total=correct+wrong+skipped;
    const score=correct-wrong*0.5;
    const segment=segmentsSeen.size===1?([...segmentsSeen][0] as string):args.segment;
    const store=readStore();
    const sessionId=store.nextId++;
    store.sessions.push({ id:sessionId, mode:args.mode, segment, subject:args.subject, chapter:args.chapter, exam:args.exam,
      total, correct, wrong, skipped, score, timeTakenSec:args.timeTakenSec, totalTimeSec:args.totalTimeSec,
      createdAt:new Date().toISOString(),
      answers:args.results.filter(r=>BY_ID.has(r.questionId)) });
    store.sessions=store.sessions.slice(-200);
    for(const id of wrongIds){
      const ex=store.wrong.find(w=>w.questionId===id);
      if(ex){ ex.timesWrong+=1; ex.lastWrongAt=Date.now(); }
      else store.wrong.push({questionId:id,timesWrong:1,lastWrongAt:Date.now()});
    }
    store.wrong=store.wrong.filter(w=>!correctIds.includes(w.questionId));
    const act=store.activity.find(a=>a.day===args.today);
    if(act){ act.questionsAnswered+=correct+wrong; act.sessions+=1; }
    else store.activity.push({day:args.today,questionsAnswered:correct+wrong,sessions:1});
    writeStore(store);
    return { total, correct, wrong, skipped, score, wrongAdded:wrongIds.length, sessionId };
  },
  async submitSession(args:Parameters<typeof api.submitSessionSync>[0]){
    await load();
    return api.submitSessionSync(args);
  },
  async getHistory(args:{segment:string}){
    await load();
    const rows=[...readStore().sessions].sort((a,b)=>b.id-a.id).slice(0,500);
    const filtered=args.segment?rows.filter(r=>(r.segment||"bcs")===args.segment):rows;
    return { sessions:filtered.slice(0,200).map(toSessionRow) };
  },
  async getSessionReview(args:{sessionId:number}){
    await load();
    const session=readStore().sessions.find(s=>s.id===args.sessionId);
    if(!session) throw new Error("That saved result was not found.");
    const questions:ReturnType<typeof toTestQuestion>[]=[];
    const chosen:(number|null)[]=[];
    for(const a of session.answers){
      const q=BY_ID.get(a.questionId); if(!q) continue;
      questions.push(toTestQuestion(q,false));
      chosen.push(a.chosenText===null?null:q.options.indexOf(a.chosenText));
    }
    return { session:toSessionRow(session), questions, chosen };
  },
  async getPerformance(args:{segment:string}){
    await load();
    const answers=readStore().sessions.flatMap(s=>s.answers);
    const bySubject=new Map<string,{attempted:number;correct:number}>();
    const byTopic=new Map<string,{subject:string;attempted:number;correct:number}>();
    for(const a of answers){
      if(a.chosenText===null) continue;
      const q=BY_ID.get(a.questionId); if(!q) continue;
      if(args.segment&&q.segment!==args.segment) continue;
      const isCorrect=a.chosenText===q.options[q.answer];
      const subj=bySubject.get(q.subject)??{attempted:0,correct:0};
      subj.attempted+=1; if(isCorrect) subj.correct+=1; bySubject.set(q.subject,subj);
      const topicName=q.chapter||q.subject;
      const key=JSON.stringify([q.subject,topicName]);
      const topic=byTopic.get(key)??{subject:q.subject,attempted:0,correct:0};
      topic.attempted+=1; if(isCorrect) topic.correct+=1; byTopic.set(key,topic);
    }
    const subjects=SUBJECT_ORDER.filter(name=>bySubject.has(name)).map(name=>{
      const v=bySubject.get(name) as {attempted:number;correct:number};
      return { subject:name, attempted:v.attempted, correct:v.correct,
        accuracy:v.attempted>0?Math.round((v.correct/v.attempted)*100):0 };
    });
    const weakTopics=[...byTopic.entries()].map(([key,v])=>({
      topic:(JSON.parse(key) as string[])[1]??key, subject:v.subject, attempted:v.attempted, correct:v.correct,
      accuracy:v.attempted>0?Math.round((v.correct/v.attempted)*100):0 }))
      .filter(t=>t.attempted>=3&&t.accuracy<100)
      .sort((a,b)=>a.accuracy-b.accuracy||b.attempted-a.attempted).slice(0,5);
    return { subjects, weakTopics };
  },
  async getWrongNotebook(args:{segment:string}){
    await load();
    const rows=[...readStore().wrong].sort((a,b)=>b.lastWrongAt-a.lastWrongAt||b.questionId-a.questionId);
    const items=rows.flatMap(r=>{
      const q=BY_ID.get(r.questionId); if(!q) return [];
      if(args.segment&&q.segment!==args.segment) return [];
      return [{ questionId:q.id, segment:q.segment as string, exam:q.exam, subject:q.subject, chapter:q.chapter,
        q:q.q, options:q.options, answerText:q.options[q.answer]??"", hint:q.hint, tag:q.tag, timesWrong:r.timesWrong }];
    });
    return { items };
  },
  async removeWrong(args:{questionId:number}){
    const store=readStore();
    store.wrong=store.wrong.filter(w=>w.questionId!==args.questionId);
    writeStore(store);
    return { ok:true };
  },
  async searchQuestions(args:{query:string;subject:string;segment:string}){
    await load();
    const needle=args.query.trim().toLowerCase();
    // Short Latin needles (NSI, BCS, ICT) must match as a word, not inside
    // another word ("Extension" is not NSI).
    const shortLatin=/^[a-z0-9]{2,4}$/.test(needle);
    const wordRe=shortLatin?new RegExp(`\\b${needle}\\b`):null;
    const hit=(text:string)=> wordRe?wordRe.test(text.toLowerCase()):text.toLowerCase().includes(needle);
    const matches=QUESTIONS.filter(q=>{
      if(args.segment&&q.segment!==args.segment) return false;
      if(args.subject&&q.subject!==args.subject) return false;
      return hit(q.q)||hit(q.tag)||hit(q.chapter)||hit(q.subject)||q.options.some(o=>hit(o));
    });
    const rank=(q:Question)=> hit(q.tag)?0 : (hit(q.exam)||hit(q.post))?1 : hit(q.q)?2 : (hit(q.chapter)||hit(q.subject))?3:4;
    const ranked=[...matches].sort((a,b)=>rank(a)-rank(b));
    return { totalMatches:matches.length,
      results:ranked.slice(0,50).map(q=>({ id:q.id, segment:q.segment as string, exam:q.exam, subject:q.subject,
        chapter:q.chapter, q:q.q, options:q.options, answerText:q.options[q.answer]??"", answerIndex:q.answer, hint:q.hint, tag:q.tag })) };
  },
};

export type ApiResponse<T, K extends keyof T> = T[K] extends (...a:any[]) => Promise<infer R> ? R : never;
