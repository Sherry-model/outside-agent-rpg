export type Plan='A'|'B';
export type InitialAnswer=Plan|'unknown';
export type LaterAnswer=InitialAnswer|'no_reason'|'unanswered';

export const offers={
  A:{payment:2,packageReturn:3,completionPay:1},
  B:{payment:4,packageReturn:2,completionPay:1},
} as const;

/** A quote is also the receipt once committed. Only net income is capped. */
export function quote(plan:Plan,before:number){
  const offer=offers[plan];
  const uncapped=before-offer.payment+offer.packageReturn+offer.completionPay;
  const after=Math.min(100,uncapped);
  return {plan,...offer,before,after,actualDelta:after-before,capExcluded:uncapped-after};
}

export function transact(plan:Plan,available:number){
  if(available<offers[plan].payment)throw new Error('当前 Compute 不足以支付，交易未发生；没有扣款、返还或报酬。');
  return quote(plan,available);
}

export interface DecisionSheet {
  initial:InitialAnswer;
  receipt?:ReturnType<typeof transact>;
  after?:LaterAnswer;
}
