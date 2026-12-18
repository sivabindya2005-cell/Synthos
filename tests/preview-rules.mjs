import {initializeApp} from 'firebase/app'
import {getFirestore,connectFirestoreEmulator,doc,setDoc,getDocFromServer,deleteDoc,terminate} from 'firebase/firestore'
import assert from 'node:assert/strict'
setTimeout(()=>process.exit(2),25000).unref(); const dbs=[]
function client(name,uid){
 const db=getFirestore(initializeApp({projectId:'demo-synthos'},name))
 connectFirestoreEmulator(db,'127.0.0.1',18188,uid?{mockUserToken:{sub:uid,email:uid+'@example.test'}}:{})
 dbs.push(db)
 return doc(db,'cases',name.split('-')[0])
}
const id='test'+Date.now()
const owner=client(id+'-owner','alpha'),other=client(id+'-other','beta'),guest=client(id+'-guest'),again=client(id+'-reload','alpha')
const data={ownerUid:'alpha',caseId:id,engineVersion:'preview'}
const denied=p=>assert.rejects(p,e=>e.code==='permission-denied')
try{
 await setDoc(owner,data)
 assert.deepEqual((await getDocFromServer(again)).data(),data)
 for(const ref of [other,guest]){
 await denied(getDocFromServer(ref))
 await denied(setDoc(ref,data))
 await denied(deleteDoc(ref))
 }
 await denied(setDoc(owner,{...data,ownerUid:'beta'}))
 await deleteDoc(owner)
 console.log('Case persistence across clients, guest and account isolation, ownership and deletion passed')
}finally{await Promise.all(dbs.map(terminate))}
