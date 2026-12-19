import {put} from '@vercel/blob'
import {randomUUID} from 'node:crypto'
const recent=new Map()
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  const {CONSULT_OPERATOR:operator,CONSULT_EMAIL:email,CONSULT_DAYS:period,BLOB_READ_WRITE_TOKEN}=process.env
  const days=Number(period)
  const enabled=!!(operator && email && Number.isInteger(days) && days>=1 && days<=730 && BLOB_READ_WRITE_TOKEN)
  const notice=enabled ? operator+'에서 상담 연락을 위해 성함, 휴대전화 번호, 대출 종류 및 선택한 지역과 시간을 수집합니다. Vercel 비공개 저장소(서울)에 접수 후 '+days+'일간 보관 후 자동 삭제합니다. 동의를 거부할 수 있으며 거부 시 상담 접수가 어렵습니다. 열람·삭제 문의 '+email : '현재 온라인 상담 접수를 준비 중입니다. 개인정보를 입력하지 마세요.'
  if(req.method==='GET')return res.json({enabled,notice})
  if(req.method!=='POST')return res.status(405).end()
  if(!enabled)return res.status(503).end()
  if(req.headers.origin!=='https://'+req.headers.host || !/^application\/json\b/i.test(req.headers['content-type']||''))return res.status(403).end()
  if(Number(req.headers['content-length'])>4096)return res.status(413).end()
  const {customer,phone,product,area='',time='',consent,policy}=req.body||{}
  if(consent!==true||policy!==notice||typeof customer!=='string'||!/^[-\p{L} .']{2,30}$/u.test(customer.trim())||typeof phone!=='string'||!/^010\d{8}$/.test(phone)||typeof area!=='string'||area.length>50||!['','오전','오후','시간 무관'].includes(time)||!['아파트 구입자금','생활안정자금','대환대출 갈아타기','기타 상담'].includes(product))return res.status(400).end()
  const now=Date.now(), ip=req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress
  for(const [key,until] of recent)if(until<=now)recent.delete(key)
  if(recent.has(ip))return res.status(429).end()
  recent.set(ip,now+30000)
  const created=new Date().toISOString()
  try{
    await put('consult/'+created.slice(0,10)+'/'+randomUUID()+'.json',JSON.stringify({customer:customer.trim(),phone,product,area,time,consent,policy,created}),{access:'private',contentType:'application/json',ttlDays:days})
    return res.status(201).json({saved:true})
  }catch{recent.delete(ip);return res.status(503).end()}
}
