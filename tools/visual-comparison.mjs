// CI does not retain the PNGs. Identify the affected region and its nearest
// visible control in the log without allowing any pixel tolerance.
export async function difference(page, classic, angular, region = '.pod') {
  return page.evaluate(async ({urls,region})=>{
    const [a,b] = await Promise.all(urls.map(async url=>{
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      canvas.width = image.width
      canvas.height = image.height
      context.drawImage(image,0,0)
      return context.getImageData(0,0,image.width,image.height)
    }))
    if (a.width!==b.width || a.height!==b.height) return {sizes:[[a.width,a.height],[b.width,b.height]]}
    const left = new Uint32Array(a.data.buffer), right = new Uint32Array(b.data.buffer)
    let x1=a.width, y1=a.height, x2=0, y2=0, pixels=0
    for (let i=0; i<left.length; i++) {
      if (left[i]===right[i]) continue
      const x=i%a.width, y=Math.floor(i/a.width)
      x1=Math.min(x,x1); y1=Math.min(y,y1); x2=Math.max(x,x2); y2=Math.max(y,y2)
      pixels++
    }
    const elements = Array.from(document.querySelectorAll(region+' *')).filter(element=>{
      const box=element.getBoundingClientRect()
      return box.width && box.height && box.left<=x1 && box.right>=x1 && box.top<=y1 && box.bottom>=y1
    }).slice(-4).map(el=>el.id || el.getAttribute('class') || el.tagName)
    return {pixels,box:[x1,y1,x2,y2],elements}
  }, {region,urls:[classic,angular].map(png=>'data:image/png;base64,'+png.toString('base64'))})
}

// Wait for two identical frames on each page independently. The other
// renderer's image never influences which frame is used.
export async function settledCapture(page,name,capture) {
  let previous
  for (let attempt=0;attempt<5;attempt++) {
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
    const png = await capture()
    if (previous?.equals(png)) return png
    previous = png
  }
  throw Error('Image did not settle for '+name)
}
