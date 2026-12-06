export function remainingPercent(elapsed,target) {
  return target>0?Math.max(0,Math.min(100,(1-elapsed/target)*100)):0;
}
