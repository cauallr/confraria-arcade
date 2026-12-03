import {z} from 'zod';
export const securityLimitsSchema=z.object({
  maxConnections:z.number().int().min(1).max(20_000).default(2000),
  maxSessions:z.number().int().min(1).max(100_000).default(10_000),
  maxRooms:z.number().int().min(1).max(10_000).default(250),
  connectionsPerMinute:z.number().int().min(1).max(100_000).default(1200),
  createsPerMinute:z.number().int().min(1).max(10_000).default(30),
  eventsPerSocket:z.number().int().min(1).max(10_000).default(120),
  eventsPerIp:z.number().int().min(1).max(1_000_000).default(20_000),
}).strict();
export type SecurityLimits=z.infer<typeof securityLimitsSchema>;
/** Bounded counters, including invalid requests. No user-provided forwarded IP is trusted. */
export class WindowLimiter {
  private readonly buckets=new Map<string,{until:number;count:number}>();
  private readonly now:()=>number;
  private readonly capacity:number;
  constructor(now:()=>number=Date.now,capacity=4096){this.now=now;this.capacity=capacity;}
  allow(key:string,limit:number,windowMs:number) {
    const now=this.now();let bucket=this.buckets.get(key);
    if(!bucket||bucket.until<=now) {
      if(!bucket&&this.buckets.size>=this.capacity) {
        for(const [id,value] of this.buckets) if(value.until<=now)this.buckets.delete(id);
        if(this.buckets.size>=this.capacity)return false;
      }
      bucket={until:now+windowMs,count:0};this.buckets.set(key,bucket);
    }
    if(bucket.count>=limit)return false;bucket.count++;return true;
  }
  forget(key:string){this.buckets.delete(key);}
}
export function allowedOrigin(origin:string|undefined,host:string|undefined,allowlist:readonly string[]|undefined) {
  if(!origin)return true; // Non-browser clients still require the same session authorization.
  try {
    const url=new URL(origin);if(!['http:','https:'].includes(url.protocol)||url.origin!==origin)return false;
    return allowlist?allowlist.includes(url.origin):url.host===host;
  }catch{return false;}
}
