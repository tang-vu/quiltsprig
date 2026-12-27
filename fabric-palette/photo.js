/* Local image boundary. Read only signature, dimension and container fields.
   Skip application metadata by its length. The browser applies orientation
   when drawing the file. No general metadata reader, storage or upload API.
   PNG chunks https://www.w3.org/TR/png-3/
   WebP container https://developers.google.com/speed/webp/docs/riff_container */
"use strict";
const quiltPhoto = (() => {
  const WIDTH=1200, HEIGHT=900;
  const limits=Object.freeze({bytes:12000000,pixels:25000000,side:8192,name:255});
  const fail=kind=>{const error=new Error(kind);error.kind=kind;throw error;};
  const signalCheck=signal=>{if(signal?.aborted)fail("stopped");};
  function validSize(width,height) {
    if(!width||!height)fail("damaged");
    if(width>limits.side||height>limits.side||width*height>limits.pixels)fail("dimensions");
    return {width,height};
  }
  const code=(block,offset=0)=>String.fromCharCode(...new Uint8Array(block.buffer,block.byteOffset+offset,4));
  const le24=(view,i)=>view.getUint16(i,true)+65536*view.getUint8(i+2);

  async function inspect(file,signal) {
    signalCheck(signal);
    if(!file||!Number.isSafeInteger(file.size)||file.size<2)fail("damaged");
    if(file.size>limits.bytes)fail("size");
    const name=String(file.name||"");
    if(name.length>limits.name||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name))fail("name");
    const media=(file.type||"").toLowerCase();
    if(media==="image/apng")fail("animated");
    const extensions={"image/jpeg":["jpg","jpeg","jpe"],"image/png":["png"],"image/webp":["webp"]};
    if(media&&!Object.hasOwn(extensions,media))fail("format");
    async function peek(start,length){
      signalCheck(signal);
      if(start<0||start+length>file.size)fail("damaged");
      const bytes=await file.slice(start,start+length).arrayBuffer();
      signalCheck(signal);
      if(bytes.byteLength!==length)fail("damaged");
      return new DataView(bytes);
    }
    async function jpeg(){
      if((await peek(file.size-2,2)).getUint16(0)!==0xffd9)fail("damaged");
      let pos=2;
      for(let i=0;i<192;i++){
        const marker=(await peek(pos,2)).getUint16(0);
        if(marker===0xffff){pos++;continue;}
        if(marker<0xff01||marker===0xffda||marker===0xffd9)fail("damaged");
        const length=(await peek(pos+2,2)).getUint16(0);
        if(length<2||pos+2+length>file.size)fail("damaged");
        if(marker===0xffc0||marker===0xffc1||marker===0xffc2){
          if(length<8)fail("damaged");
          const dimensions=await peek(pos+5,4);
          return validSize(dimensions.getUint16(2),dimensions.getUint16(0));
        }
        pos+=2+length;
      }
      fail("damaged");
    }
    async function png(){
      const header=await peek(0,24);
      if(header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||
         header.getUint32(8)!==13||code(header,12)!=="IHDR")fail("damaged");
      const size=validSize(header.getUint32(16),header.getUint32(20));
      const end=await peek(file.size-12,8);
      if(end.getUint32(0)!==0||code(end,4)!=="IEND")fail("damaged");
      let pos=33;
      for(let i=0;i<192;i++){
        const chunk=await peek(pos,8);
        const kind=code(chunk,4);
        if(kind==="acTL"||kind==="fcTL"||kind==="fdAT")fail("animated");
        if(kind==="IHDR"||kind==="IEND")fail("damaged");
        pos+=12+chunk.getUint32(0);
        if(pos>file.size-12)fail("damaged");
        if(kind==="IDAT")return size;
      }
      fail("damaged");
    }
    async function webp(){
      const riff=await peek(0,12);
      if(code(riff)!=="RIFF"||code(riff,8)!=="WEBP")fail("format");
      if(riff.getUint32(4,true)!==file.size-8)fail("damaged");
      let pos=12,canvas=null,photo=null;
      for(let i=0;pos<file.size&&i<192;i++){
        const chunk=await peek(pos,8);
        const tag=code(chunk),length=chunk.getUint32(4,true);
        const start=pos+8;
        pos=start+length+length%2;
        if(pos>file.size)fail("damaged");
        if(tag==="ANIM"||tag==="ANMF")fail("animated");
        if(tag==="VP8X"){
          if(canvas||length!==10||photo)fail("damaged");
          const bytes=await peek(start,10);
          if(bytes.getUint8(0)&2)fail("animated");
          canvas=validSize(le24(bytes,4)+1,le24(bytes,7)+1);
        } else if(tag==="VP8L"){
          if(photo||length<5)fail("damaged");
          const bytes=await peek(start,5);
          if(bytes.getUint8(0)!==0x2f)fail("damaged");
          const bits=bytes.getUint32(1,true);
          photo=validSize((bits&16383)+1,((bits>>>14)&16383)+1);
        } else if(tag==="VP8 "){
          if(photo||length<10)fail("damaged");
          const bytes=await peek(start,10);
          if(le24(bytes,3)!==0x2a019d)fail("damaged");
          photo=validSize(bytes.getUint16(6,true)&16383,bytes.getUint16(8,true)&16383);
        }
      }
      if(!photo||pos!==file.size||(canvas&&(canvas.width!==photo.width||canvas.height!==photo.height)))fail("damaged");
      return photo;
    }
    const head=(await peek(0,2)).getUint16(0);
    const type=head===0xffd8?"image/jpeg":head===0x8950?"image/png":head===0x5249?"image/webp":null;
    if(!type||media&&media!==type)fail("format");
    if(name.includes(".")&&!extensions[type].includes(name.split(".").pop().toLowerCase()))fail("format");
    const size=await (type==="image/jpeg"?jpeg():type==="image/png"?png():webp());
    return {type,...size};
  }

  // Keep only a capped raster and revoke the temporary blob URL on every
  // outcome, including cancellation and native decoder errors.
  async function raster(blob,expected,signal) {
    signalCheck(signal);
    const img=new Image();
    const url=URL.createObjectURL(blob);
    const canvas=document.createElement("canvas");
    const cancel=()=>img.removeAttribute("src");
    try{
      signal?.addEventListener("abort",cancel,{once:true});
      img.decoding="async";
      img.src=url;
      await img.decode();
      signalCheck(signal);
      const w=img.naturalWidth,h=img.naturalHeight;
      validSize(w,h);
      if(expected && !((w===expected.width&&h===expected.height)||(h===expected.width&&w===expected.height)))fail("damaged");
      const scale=Math.min(WIDTH/w,HEIGHT/h);
      const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
      canvas.width=width;
      canvas.height=height;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(img,0,0,width,height);
      const data=ctx.getImageData(0,0,width,height).data;
      return {width,height,data,left:Math.floor((WIDTH-width)/2),top:Math.floor((HEIGHT-height)/2)};
    } finally {
      signal?.removeEventListener("abort",cancel);
      cancel();
      URL.revokeObjectURL(url);
      canvas.width=1;
      canvas.height=1;
    }
  }
  async function fromFile(file,signal) {
    const expected=await inspect(file,signal);
    // The native image decoder sees only the three verified raster types.
    return raster(file.slice(0,file.size,expected.type),expected,signal);
  }
  function display(canvas,image) {
    canvas.width=WIDTH;
    canvas.height=HEIGHT;
    const ctx=canvas.getContext("2d");
    if(!image)return;
    ctx.putImageData(new ImageData(image.data,image.width,image.height),image.left,image.top);
    ctx.globalCompositeOperation="destination-over";
    ctx.fillStyle="#ffffff";
    ctx.fillRect(image.left,image.top,image.width,image.height);
    ctx.globalCompositeOperation="source-over";
  }
  return Object.freeze({limits,WIDTH,HEIGHT,inspect,fromFile,display,
    // This path is solely for the built-in, authored drawing in sample.js.
    demo:signal=>raster(new Blob([fabricSample()],{type:"image/svg+xml"}),null,signal)});
})();
if(typeof module!=="undefined")module.exports=quiltPhoto;
