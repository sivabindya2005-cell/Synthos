import {initializeApp} from 'firebase/app'
import {connectAuthEmulator} from 'firebase/auth'
import {connectFirestoreEmulator,doc,getDocFromServer,terminate} from 'firebase/firestore'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19099'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18080') throw Error('Local emulator required')
initializeApp({projectId:'demo-synthos',apiKey:'demo-only'})
const m=await import('../src/firebase.ts')
connectAuthEmulator(m.auth,'http://127.0.0.1:19099',{disableWarnings:true})
connectFirestoreEmulator(m.db,'127.0.0.1',18080)
const email='qa@example.test',pass=randomUUID()
try {
 await assert.rejects(m.registerWithUsernameAndPassword('tester',pass),/email/)
 const {user}=await m.registerWithUsernameAndPassword('tester',pass,{email})
 const data=(await getDocFromServer(doc(m.db,'users',user.uid))).data()
 assert.equal(data.email,email)
 assert.equal(data.role,'user')
 assert.equal(data.username,'tester')
 assert.ok(!JSON.stringify(data).includes(pass))
 await m.signOutUser()
 assert.equal(m.auth.currentUser,null)
 const again=await m.loginWithUsernameOrEmail(email,pass)
 assert.equal(again.user.uid,user.uid)
 await m.sendPasswordReset(email)
 console.log('PASS email signup, Firestore profile, logout, login and reset request')
}finally{await terminate(m.db)}
