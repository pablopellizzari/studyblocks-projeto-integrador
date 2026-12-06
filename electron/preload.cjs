const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studyblocks', {
  getState:()=>ipcRenderer.invoke('state:get'),
  action:(action,payload)=>ipcRenderer.invoke('state:action',action,payload),
  window:(action,payload)=>ipcRenderer.invoke('window:action',action,payload),
  backup:(action)=>ipcRenderer.invoke('backup:action',action),
  subscribe:(fn)=> { const listener=(_event,state)=>fn(state); ipcRenderer.on('state:updated',listener); return ()=>ipcRenderer.removeListener('state:updated',listener); }
});
