import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "../lib/workshop.mjs";

const code = "22222222-1111-4111-8111-111111111111";
const profile = { id: "fixture", role: "administrador", workshop_id: 9 };

async function call(path, body, headers={}) {
  let data;
  const res = { statusCode: 200, setHeader(){}, end(payload){ data=JSON.parse(payload); } };
  await handler({ url:"/api/"+path, method:body?"POST":"GET", body,
    headers:{origin:"http://127.0.0.1:5190",cookie:"te_session=fixture",...headers},
    socket:{remoteAddress:"test"} },res);
  return {status:res.statusCode, data};
}

function mock(t,respond) {
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    const p=new URL(url).pathname;
    if(p==="/auth/v1/user") return Response.json({id:profile.id});
    if(p==="/rest/v1/profiles") return Response.json([profile]);
    return Response.json(respond(p,options.body && JSON.parse(options.body),url));
  });
}

test("Solo el propietario puede crear talleres. El servidor ignora permisos enviados por el navegador",async t=>{
  let owner=false;
  let created;
  mock(t,(path,body)=>{
    if(path.endsWith("/workshop_context"))return {owner};
    if(path.endsWith("/open_workshop")){ created=body; return code; }
    throw Error(path);
  });
  const body={name:"  Taller del Centro  ",email:"Prueba@example.com",owner:true,workshop_id:1};
  assert.equal((await call("workshops",body)).status,403);
  assert.equal((await call("workshops")).status,403);
  assert.equal(created,undefined);
  owner=true;
  assert.equal((await call("workshops",{...body,name:"<x>"})).status,400);
  assert.equal((await call("workshops",body)).data.code,code);
  assert.deepEqual(created,{shop_name:"Taller del Centro",admin_email:"prueba@example.com"});
});

test("Operación usa el taller del perfil y rechaza escrituras de una pestaña anterior",async t=>{
  let read;
  mock(t,(path,body,url)=>{
    if(path.endsWith("/workshop_operations")){
      read=url;
      return [{data:{vehicles:[]},revision:0}];
    }
    return [];
  });
  const response=await call("operations?workshop_id=1");
  assert.equal(response.data.scope,"9:fixture");
  assert.match(read,/id=eq\.9&/);
  assert.equal((await call("operations",{scope:"1:other",revision:0})).status,409);
  assert.equal((await call("records",undefined,{"x-te-profile":"other"})).status,409);
});

test("Un enlace inválido nunca registra al cliente en el taller original", async t=>{
  let signup;
  mock(t,(path,body)=>{
    if(path.endsWith("/registration_workshop")) return body.code===code?"Taller del Centro":null;
    if(path.endsWith("/signup")){signup=body;return {};}
    throw Error(path);
  });
  const body={first_name:"Prueba",last_name:"Registro",email:"prueba@example.com",password:"testpass-123456",role:"administrador",workshop_id:1};
  assert.equal((await call("register",{...body,code:"no"})).status,400);
  assert.equal((await call("register",{...body,code:code.replace(/^2/,"3")})).status,404);
  assert.equal(signup,undefined);
  assert.equal((await call("register",{...body,code})).status,200);
  assert.deepEqual(signup.data,{full_name:"Prueba Registro",registration_code:code});
});