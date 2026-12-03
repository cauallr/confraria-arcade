import {monitorEventLoopDelay,performance} from 'node:perf_hooks';
import {createArcadeServer} from '../apps/server/dist/app.js';
const histogram=monitorEventLoopDelay({resolution:10});histogram.enable();const began=performance.now();const cpu=process.cpuUsage();let peakRss=process.memoryUsage().rss;
// Only the local load generator shares one IP. Production defaults stay unchanged.
const app=createArcadeServer({limits:{maxConnections:2000,maxSessions:5000,maxRooms:250,connectionsPerMinute:5000,createsPerMinute:1000,eventsPerIp:200_000}});
const sampler=setInterval(()=>{peakRss=Math.max(peakRss,process.memoryUsage().rss);},250).unref();
app.httpServer.listen(0,'127.0.0.1',()=>process.send?.({type:'ready',port:app.httpServer.address().port}));
process.on('message',async message=>{
  if(message==='metrics'){const memory=process.memoryUsage();const used=process.cpuUsage(cpu);process.send?.({type:'metrics',elapsedMs:Math.round(performance.now()-began),rssMB:Math.round(memory.rss/1048576),heapMB:Math.round(memory.heapUsed/1048576),peakRssMB:Math.round(Math.max(memory.rss,peakRss)/1048576),cpuUserMs:Math.round(used.user/1000),cpuSystemMs:Math.round(used.system/1000),eventLoopP95Ms:Number((histogram.percentile(95)/1e6).toFixed(2)),eventLoopMaxMs:Number((histogram.max/1e6).toFixed(2))});}
  if(message==='shutdown'){clearInterval(sampler);histogram.disable();await app.close();process.exit(0);}
});
process.on('disconnect',()=>{void app.close().finally(()=>process.exit(0));});
