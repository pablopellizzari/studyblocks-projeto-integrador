// Runtime palette rendering keeps the approved source artwork intact.
export const EATING_PROP_REGIONS=[{x:.40,y:.53,width:.20,height:.14},{x:.30,y:.44,width:.21,height:.09},{x:.46,y:.425,width:.055,height:.15}];

export function renderPalette(pixels,width,height,{protectedRegions=[]}={}) {
  const output=new Uint8ClampedArray(pixels);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=(y*width+x)*4,r=output[i],g=output[i+1],b=output[i+2],alpha=output[i+3];
    const px=x/width,py=y/height;
    const tie=px>.32&&px<.68&&py>.43&&py<.78;
    const belt=px>.3&&px<.7&&py>.59&&py<.82;
    const protectedPixel=protectedRegions.some(region=>px>=region.x&&px<region.x+region.width&&py>=region.y&&py<region.y+region.height);
    // Discard partially transparent matte spill; ties and belt buckles retain their original colors.
    if(alpha<190||(!protectedPixel&&!tie&&r>180&&g<70&&b<70)||(!protectedPixel&&!belt&&r>185&&g>155&&b<90)) {output[i+3]=0;continue;}
    output[i+3]=255;
  }
  return output;
}

