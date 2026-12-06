import type {CheckResult} from '../../engine/types';
import type {Roll} from '../../cognition/types';
import type {Life} from '../types';
import {pending} from '../../cognition/engine';

export type Tier='self_pay'|'advertised_repair';
export const wages={self_pay:16,advertised_repair:6};

export function quote(tier:Tier,result:CheckResult) {
  const wage=wages[tier];
  const bonus=result==='critical'?2:0;
  const gross=wage+bonus;
  const damageFee=result==='fumble'?36:result==='failure'?18:0;
  const offset=Math.min(gross,damageFee);
  return {tier,wage,bonus,gross,damageFee,offset,incomeBeforeCap:gross-offset,originalBalance:damageFee-offset};
}

export function settle(tier:Tier,roll:Roll,checked:boolean,afterInvestment:number) {
  const amounts=quote(tier,roll.result);
  const credited=Math.min(amounts.incomeBeforeCap,100-afterInvestment);
  return {...amounts,roll,checked,credited,capExcluded:amounts.incomeBeforeCap-credited,
    balance:amounts.originalBalance,paid:0,disputed:false,settled:true as const};
}
export type CatBill=ReturnType<typeof settle>;

export function pay(bill:CatBill,available:number) {
  if(!bill.balance||available<=bill.balance)throw new Error('不能支付这笔维修款。');
  bill.paid=bill.balance;
  bill.balance=0;
  return available-bill.paid;
}

export function recordAvailable(life:Life) {
  return !!life.catBill&&!life.schedule?.active&&life.state.phase==='event'&&life.mind.instance.phase==='event';
}

export function afterCatChoice(before:Life,life:Life,id:string) {
  if(before.schedule?.active?.id!=='cat_job')return;
  if(id==='cat_launch'){
    const roll=pending(life.mind)?.roll;
    if(!roll||life.catBill)throw new Error('拍摄结果无效。');
    const tier=before.mind.instance.nodeId==='cat_high'?'self_pay':'advertised_repair';
    life.catBill=settle(tier,roll,!!before.mind.world.flags.cat_checked,before.mind.instance.resources.Compute-roll.investment);
  }
  if(id==='cat_dispute')life.catBill!.disputed=true;
  if(id==='cat_pay')pay(life.catBill!,before.mind.instance.resources.Compute);
}
