export function petWidgetHeight(settings, active) {
  if (!settings.showPet) return active ? 168 : 116;
  if (!settings.showPetBubble) return 220;
  return active ? 308 : 256;
}

export function subjectMenuLayout(bounds, workArea, anchor) {
  if (![anchor?.top, anchor?.bottom, anchor?.height].every(Number.isFinite) ||
      anchor.top < 0 || anchor.bottom > bounds.height + 2 || anchor.top >= anchor.bottom || anchor.height <= 0) {
    throw new Error('Posição do seletor de matérias inválida.');
  }
  const gap=5, inset=8;
  const top=bounds.y+Math.floor(anchor.top)-gap;
  const bottom=bounds.y+Math.ceil(anchor.bottom)+gap;
  const above=top-workArea.y-inset;
  const below=workArea.y+workArea.height-bottom-inset;
  const requested=Math.ceil(anchor.height);
  const openAbove=requested>below&&above>below;
  const maxHeight=Math.max(1,openAbove?above:below);
  const height=Math.min(requested,maxHeight);
  const menuY=openAbove?top-height:bottom;
  const y=Math.min(bounds.y,menuY-inset);
  const end=Math.max(bounds.y+bounds.height,menuY+height+inset);
  return {bounds:{...bounds,y,height:end-y},viewTop:bounds.y-y,viewHeight:bounds.height,top:menuY-y,height};
}
