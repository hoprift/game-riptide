export async function mockSocial(page){
  await page.addInitScript(()=>{
    window.hopriftGame={mount(adapter){
      window.enterMatch=(name,room)=>adapter.enter({
        name,room,host:!room,size:2,ready(code){window.roomKey=code},end(){}
      })
      adapter.socialReady(()=>{window.socialOpened=true})
    }}
  })
}
