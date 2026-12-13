/** Pure page navigation only; answers, payments and exits keep their result pages. */
export function gapNavigation(node:string,choice:string):boolean {
  return (node==='gap_entry'&&choice==='gap_view')
    || (node==='gap_mail'&&choice==='gap_open')
    || (node==='gap_material'&&['gap_public','gap_private'].includes(choice))
    || (node==='gap_public'&&choice==='gap_gap_public_back')
    || (node==='gap_private'&&choice==='gap_gap_private_back');
}
