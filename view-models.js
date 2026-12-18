// Keep only the drawn model attached. Three traverses even invisible children.
export function viewModels(hands,socket){
  let current
  function select(entry,outside){
    const next=entry&&(outside?entry.tp:entry.fp)
    if(current===next)return
    current?.root.removeFromParent()
    current=next
    if(next){
      next.root.visible=true
      ;(outside?socket:hands).add(next.root)
    }
  }
  function prepare(entries,avatar,scene,compile){
    const added=[]
    function attach(parent,node){
      if(node.parent)return
      parent.add(node)
      added.push(node)
    }
    try{
      attach(scene,avatar)
      for(const {fp,tp} of entries){
        attach(hands,fp.root)
        attach(socket,tp.root)
      }
      // compileAsync traverses the scene synchronously before polling programs.
      compile()
    }finally{
      for(const node of added)node.removeFromParent()
    }
  }
  return {select,prepare}
}
