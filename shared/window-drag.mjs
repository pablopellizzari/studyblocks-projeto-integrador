export function dragPoint(point) {
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||Math.abs(point.x)>100000||Math.abs(point.y)>100000)throw new Error('Posição de arraste inválida.');
  return {x:Math.round(point.x),y:Math.round(point.y)};
}

export function dragBounds(origin,point,area) {
  const {width,height}=origin.bounds;
  return {
    x:Math.round(Math.max(area.x,Math.min(origin.bounds.x+point.x-origin.point.x,area.x+area.width-width))),
    y:Math.round(Math.max(area.y,Math.min(origin.bounds.y+point.y-origin.point.y,area.y+area.height-height))),
    width,height,
  };
}
