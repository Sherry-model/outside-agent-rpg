import {tr,t} from '../../i18n';
import {weight} from '../../cognition/engine';
import type {Life} from '../types';
import {recordAvailable} from './bill';
import copy from './copy.json';

const {record,billing,settlement,settlement_matrix_copy,preflight,choices}=copy;

function insufficient(available:number,balance:number) {
  return balance>0&&available<=balance?
    `<p>${tr(billing.insufficient,{available,balance,shortfall:balance+1-available})}</p>`:'';
}

export function catReceipt(life:Life) {
  const bill=life.catBill;
  if(!bill||life.schedule?.active?.id!=='cat_job'||life.mind.instance.nodeId==='cat_high'||life.mind.instance.nodeId==='cat_low')return '';
  const key=`${bill.tier}_${bill.roll.result}` as keyof typeof settlement_matrix_copy;
  const available=life.mind.instance.resources.Compute;
  if(bill.paid)return `<p>${tr(billing.paid,{paid:bill.paid,available})}</p>`;
  return `<aside class="context-card"><p>${tr(settlement_matrix_copy[key],{credited:bill.credited,capExcluded:bill.capExcluded})}</p>
    <p>${tr(settlement.investment,{investment:bill.roll.investment})}</p>
    <p>${tr(record.labels.available)} · ${available}</p>${insufficient(available,bill.balance)}</aside>`;
}

export function catRecord(life:Life) {
  const b=life.catBill;
  if(!b||life.schedule?.active?.id==='cat_job')return '';
  const available=life.mind.instance.resources.Compute;
  const status=b.disputed?(b.paid?'paid_disputed':'disputed'):b.paid?'paid':b.balance?'unpaid':'none';
  const values={contract:t(preflight.names[b.tier]),available,wage:b.wage,bonus:b.bonus,gross:b.gross,
    damage:b.damageFee,offset:b.offset,income:b.incomeBeforeCap,credited:b.credited,cap:b.capExcluded,
    investment:b.roll.investment,originalBalance:b.originalBalance,paid:b.paid,balance:b.balance,
    status:t(record.status[status]),checked:t(record.status[b.checked?'checked':'unchecked'])};
  const rows=(Object.keys(values) as (keyof typeof values)[]).map(k=>`<p>${tr(record.labels[k])} · ${values[k]}</p>`).join('');
  const active=recordAvailable(life);
  const terms=life.mind.instance.context.items.some(item=>item.sourceId==='cat_record_terms');
  const showTerms=terms?`<details open><summary>${tr(copy.contract.title)}</summary>${copy.contract.body.map(s=>`<p>${tr(s)}</p>`).join('')}</details>`:
    `<button class="text-button" data-cat-record="terms" ${active&&weight(life.mind)<life.mind.instance.context.capacity?'':'disabled'}>${tr(choices.read_record_terms.text)}</button>`;
  const payment=b.balance?`<button class="secondary" data-cat-record="pay" ${active&&available>b.balance?'':'disabled'}>${tr(choices.pay.text,{balance:b.balance})}</button>`:
    b.disputed?tr(billing.paid_disputed):'';
  return `<section class="context-card"><h2>${tr(record.title)}</h2>
    <p>${tr(record.labels.available)} · ${available} / ${tr(record.labels.balance)} · ${b.balance} · ${tr(record.status[status])}</p>
    ${payment}${insufficient(available,b.balance)}
    <details ${terms?'open':''}><summary>${tr(settlement.title)}</summary>${rows}<p>${tr(record.external_notice)}</p>${showTerms}</details></section>`;
}
