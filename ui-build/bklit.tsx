import {Component, useEffect, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {MotionConfig,useReducedMotion} from 'motion/react';
import {curveLinear} from 'd3-shape';
import {BarChart} from './.upstream/bklit/packages/ui/src/charts/bar-chart';
import {Bar} from './.upstream/bklit/packages/ui/src/charts/bar';
import {BarXAxis} from './.upstream/bklit/packages/ui/src/charts/bar-x-axis';
import {Grid} from './.upstream/bklit/packages/ui/src/charts/grid';
import {YAxis} from './.upstream/bklit/packages/ui/src/charts/y-axis';
import {LineChart} from './.upstream/bklit/packages/ui/src/charts/line-chart';
import {Line} from './.upstream/bklit/packages/ui/src/charts/line';
import {XAxis} from './.upstream/bklit/packages/ui/src/charts/x-axis';
import {ChartTooltip} from './.upstream/bklit/packages/ui/src/charts/tooltip/chart-tooltip';
const palette=['var(--blue)','var(--chart-green)','var(--chart-amber)','var(--muted)'];
const format=(v:any)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('en-PK',{maximumFractionDigits:1}):'No data';
class Boundary extends Component<any,{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(){this.props.onFail();}
 render(){return this.state.failed?null:this.props.children;}
}
function RealChart({config,onReady,onPoint}:any){
 const reduced=useReducedMotion(),ref=useRef<HTMLDivElement>(null);
 const {rows,series,type,unit,fixedMax}=config;
 const data=rows.map((r:any)=>({...r,axis:r.short||r.label,date:new Date(r.label+'T12:00:00Z')}));
 const duration=reduced?0:650;
 useEffect(()=>{
  const target=ref.current;if(!target)return;
  const check=()=>{if(target.querySelector('svg')&&target.getBoundingClientRect().width>0)onReady();};
  const ob=new MutationObserver(check);ob.observe(target,{childList:true,subtree:true});check();return()=>ob.disconnect();
 },[onReady]);
 const tip=<ChartTooltip showDatePill={false} damping={reduced?0:20} content={({point,index})=>{
  const row=rows[index]||point;
  return <div className="ta-bklit-tip"><strong>{row.label}</strong>{series.map((s:any,i:number)=><div key={s.key}><span style={{color:palette[i]}}>●</span> {s.label}: <b>{format(row[s.key])}{typeof row[s.key]==='number'&&unit?' '+unit:''}</b></div>)}</div>;
 }}/>;
 return <div ref={ref} data-bklit-component={type==='line'?'LineChart':'BarChart'} onPointerMove={e=>{
  // Tooltip is handled by the real chart; keyboard inspection stays in the adjacent select.
 }}>
 <MotionConfig reducedMotion="user">{type==='line'?
 <LineChart data={data} xDataKey="date" aspectRatio="2 / 1" animationDuration={duration} yDomainTween={!reduced} yScaleDomainMax={fixedMax?fixedMax/1.1:undefined} margin={{top:16,right:16,bottom:30,left:42}}>
 <Grid horizontal fadeHorizontal={false}/>{series.map((s:any,i:number)=><Line key={s.key} dataKey={s.key} stroke={palette[i]} curve={curveLinear} showMarkers fadeEdges={false} animate={!reduced}/>)}<XAxis labels={data.map((r:any)=>r.axis)} numTicks={6}/><YAxis numTicks={4}/>{tip}</LineChart>:
 <BarChart data={data} xDataKey="axis" aspectRatio="2 / 1" animationDuration={duration} margin={{top:16,right:16,bottom:30,left:42}}>
 <Grid horizontal fadeHorizontal={false}/>{series.map((s:any,i:number)=><Bar key={s.key} dataKey={s.key} fill={palette[i]} animate={!reduced} lineCap="round"/>)}<BarXAxis maxLabels={6}/><YAxis numTicks={4}/>{tip}</BarChart>}</MotionConfig></div>;
}
export function mountBklit(host:HTMLElement,config:any,onReady:()=>void,onFail:()=>void){
 const root=createRoot(host);
 root.render(<Boundary onFail={onFail}><RealChart config={config} onReady={onReady}/></Boundary>);
 return ()=>root.unmount();
}
