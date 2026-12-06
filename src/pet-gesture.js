export const DRAG_DISTANCE=6;

export const pointerPoint=event=>({x:event.screenX,y:event.screenY});
export const startsDragging=(origin,point)=>Math.hypot(point.x-origin.x,point.y-origin.y)>=DRAG_DISTANCE;
