// Shared ticket shell used by both the IT queue and My Tickets.
const {layoutSuite} = require('./ui-layout.cjs');
const one = {count:1};
const absent = {count:0,present:0};
const phone = width => width<=700 ? {min:{height:44}} : {};
function ticketState(role,required,extra={},stable) {
  return {role,root:'.service-desk-dialog',required,stable,cap:1030,
    source:'interface/screens/service-desk.html dialog and interface/service-desk.js',
    rules:width=>({
      '[data-ticket-body]':{count:1,bounded:true},
      '[data-ticket-footer]':{count:1,bounded:true},
      '[data-ticket-footer] button':{reachable:true,readable:true,title:true},
      '[data-ticket-footer] :is([data-ticket-dismiss],[type="submit"],[data-ticket-save-close])':
        {reachable:true,...phone(width)},
      '[data-ticket-tabs] [role="tab"]':{optional:true,readable:true,...phone(width)},
      ...extra
    })};
}
function createState(role,general,error=false,reference=false) {
  const field=reference?{count:1,size:{height:42},css:{borderTopWidth:'1px'}}:one;
  const state=ticketState(role,'#service-desk-create-form',{
    'select[name="ticketKind"]':field,'select[name="categoryId"]':field,
    '[name="subject"]':field,'textarea[name="description"]':one,
    'input[type="file"][name="attachments"]':one,
    '[data-ticket-equipment-fields]':{count:Number(!general),present:1},
    '[name="equipment"]':general?{count:0,present:1}:field,
    '[name="requesterStaffId"]':role==='employee'?absent:{count:Number(general),present:1},
    '.service-desk-field-error':{count:Number(error),contrast:true},
    '[data-ticket-footer] [data-ticket-dismiss]':{count:1,text:'Cancel'},
    '[data-ticket-footer] button[form="service-desk-create-form"]':{count:1,text:'Create Ticket'},
    '.service-desk-field:not(:has(> .ticket-field-caption))':{title:true,direct:true},
    '.ticket-field-caption':role==='employee'?absent:{count:2,title:true,direct:true}
  });
  if (reference) {
    state.gutter=0;
    const rules=state.rules;
    state.rules=width=>({...rules(width),'.device-review-headline h2':{count:1,contrast:true,title:true,
      css:width>700?{fontSize:'24px',fontWeight:'800',lineHeight:'27.6px'}:{}}});
  }
  return state;
}
function action(name) {
  const form='[data-ticket-form="'+name+'"]';
  const state=ticketState('IT editor',form);
  const rules=state.rules;
  state.rules=width=>({...rules(width),
    [form+' [data-ticket-cancel]']:{count:1,text:'Cancel',...phone(width)},
    [form+' [type="submit"]']:{count:1,title:true,reachable:true,...phone(width)}
  });
  return state;
}
module.exports={layoutSuite,ticketState,createState,action,one,absent};
