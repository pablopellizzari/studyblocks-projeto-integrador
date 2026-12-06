export function cleanCompanionPixels(pixels,{preserveOpaqueRed=false}={}){
  const result=new Uint8ClampedArray(pixels);
  for(let i=0;i<result.length;i+=4){
    if(result[i+3]<190||(!preserveOpaqueRed&&result[i]>170&&result[i+1]<50&&result[i+2]<60))result[i+3]=0;
    else result[i+3]=255;
  }
  return result;
}
