import { useCallback, useEffect, useRef, useState } from 'react';
import { interactionLocked, interactionMood } from './pet-motion.js';
import { pointerPoint, startsDragging } from './pet-gesture.js';

const inside=event=>{
  const box=event.currentTarget.getBoundingClientRect();
  return event.clientX>=box.left&&event.clientX<=box.right&&event.clientY>=box.top&&event.clientY<=box.bottom;
};

export function usePetInteraction({baseMood,interactive,pressEnabled,draggable,onError}) {
  const pointer=useRef(null),errorHandler=useRef(onError);
  errorHandler.current=onError;
  const [hovered,setHovered]=useState(false),[pressed,setPressed]=useState(false),[dragging,setDragging]=useState(false);
  const canHover=interactive&&!interactionLocked(baseMood),canPress=canHover&&pressEnabled;
  const send=useCallback((action,point)=>{
    window.studyblocks?.window(action,point).catch(error=>errorHandler.current?.(error.message));
  },[]);
  const finish=useCallback((hover=false)=>{
    const current=pointer.current;pointer.current=null;
    if(current?.dragged)send('drag.end');
    setDragging(false);setPressed(false);setHovered(hover);
    if(current?.element.hasPointerCapture(current.id))current.element.releasePointerCapture(current.id);
  },[send]);
  useEffect(()=>{if(!canHover)setHovered(false);if(!canPress)setPressed(false);},[canHover,canPress]);
  useEffect(()=>{
    if(!interactive&&!draggable)return;
    const reset=()=>finish();window.addEventListener('blur',reset);
    return()=>{
      window.removeEventListener('blur',reset);
      if(pointer.current?.dragged)send('drag.end');
      pointer.current=null;
    };
  },[interactive,draggable,finish,send]);
  return {
    canPress,pressed,dragging,
    mode:canPress?'press':canHover?'hover':'locked',
    mood:interactionMood(baseMood,{interactive,pressEnabled,hovered,pressed,dragging}),
    handlers:{
      onPointerEnter:canHover?()=>{if(!pointer.current?.dragged)setHovered(true);}:undefined,
      onPointerLeave:interactive?()=>setHovered(false):undefined,
      onPointerDown:draggable||canPress?event=>{
        if(event.button!==0||pointer.current)return;
        event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current={id:event.pointerId,origin:pointerPoint(event),element:event.currentTarget,dragged:false};
        if(canPress)setPressed(true);
      }:undefined,
      onPointerMove:draggable||interactive?event=>{
        const current=pointer.current;
        if(current&&current.id!==event.pointerId)return;
        if(current&&draggable){
          const point=pointerPoint(event);
          if(!current.dragged&&startsDragging(current.origin,point)){
            current.dragged=true;setDragging(true);setPressed(false);setHovered(false);
            send('drag.start',current.origin);
          }
          if(current.dragged){send('drag.move',point);return;}
        }
        if(canHover)setHovered(inside(event));
      }:undefined,
      onPointerUp:draggable||interactive?event=>{if(pointer.current?.id===event.pointerId)finish(canHover&&inside(event));}:undefined,
      onPointerCancel:draggable||interactive?()=>finish():undefined,
      onLostPointerCapture:draggable||interactive?event=>{if(pointer.current?.id===event.pointerId)finish();}:undefined,
      onKeyDown:canPress?event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();setPressed(true);}}:undefined,
      onKeyUp:canPress?event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();setPressed(false);}}:undefined,
      onBlur:interactive||draggable?()=>finish():undefined,
    },
  };
}
