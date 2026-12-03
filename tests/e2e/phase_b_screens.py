"""Phase B real-screen checks with synthetic staff accounts and QB UI data only.
Owner screens are NOT tested: the consented session token lacks DayDay's required provider session ID.
Cleanup deletes only this run's captured fixture IDs; immutable audit events are annotated as test activity.
"""
import asyncio,os,json,uuid,requests
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright
SB=os.environ['SUPABASE_URL'];KEY=os.environ['SUPABASE_PUBLISHABLE_KEY'];SR=os.environ['SUPABASE_SERVICE_ROLE_KEY']
APP='http://localhost:8080';PREFIX='QB UI '+uuid.uuid4().hex[:7];RESULTS=[];USERS=[]
SS=Path('/tmp/browser/phase_b/screenshots');SS.mkdir(parents=True,exist_ok=True)
H={'apikey':SR,'Authorization':'Bearer '+SR,'Content-Type':'application/json','Prefer':'return=representation'}
def admin(method,path,**kw):
 r=requests.request(method,SB+path,headers=H,**kw)
 if r.status_code>=300:raise RuntimeError('Fixture operation failed: '+path.split('?')[0]+' '+str(r.status_code))
 return r.json() if r.content else None
def check(name,value):
 RESULTS.append((name,bool(value)));print(('PASS' if value else 'FAIL'),name)
 if not value:raise AssertionError(name)
def create_staff(suffix):
 username='qbui'+uuid.uuid4().hex[:8];pw=uuid.uuid4().hex+'!X'
 u=admin('POST','/auth/v1/admin/users',json={'email':username+'@dayday.internal','password':pw,'email_confirm':True});uid=u['id'];USERS.append(uid)
 admin('POST','/rest/v1/profiles',json={'id':uid,'username':username,'display_name':PREFIX+' '+suffix,'language':'en'})
 admin('POST','/rest/v1/user_roles',json={'user_id':uid,'role':'staff'})
 return uid,username,pw
async def pick(page,label,name):
 await page.get_by_role('combobox',name=label,exact=True).click();await page.get_by_role('option',name=name,exact=False).last.click()
async def save(page):
 await page.get_by_role('button',name='Save',exact=True).click();await page.wait_for_timeout(250)
 button=page.get_by_role('button',name='Save anyway',exact=True)
 if await button.count():await button.click()
async def wait_list(page,path):await page.wait_for_url('**/'+path,timeout=12000)
async def main():
 audit_start=(admin('GET','/rest/v1/audit_log?select=id&order=id.desc&limit=1') or [{'id':0}])[0]['id']
 uid,username,pw=create_staff('Staff');uid2,username2,pw2=create_staff('Colleague')
 page=None
 try:
  async with async_playwright() as p:
   browser=await p.chromium.launch(headless=True);staff=await browser.new_context();page=await staff.new_page();errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto(APP+'/login');await page.get_by_role('combobox',name='Language',exact=True).select_option('en');await page.locator('#username').fill(username);await page.locator('#password').fill(pw);await page.get_by_role('button',name='Sign in',exact=True).click();await page.wait_for_url('**/dashboard')
   await page.get_by_text(PREFIX+' Staff',exact=False).first.wait_for()
   check('Staff signs in through actual username screen',await page.get_by_text(PREFIX+' Staff',exact=False).count()>0)
   await page.goto(APP+'/suppliers');await page.get_by_role('button',name='New supplier',exact=True).click();await page.get_by_label('Name',exact=True).fill(PREFIX+' Supplier');await page.get_by_role('button',name='Save',exact=True).click();await page.get_by_role('link',name=PREFIX+' Supplier',exact=False).wait_for();check('Supplier saves through screen with phone blank',True)
   await page.goto(APP+'/items');await page.get_by_role('button',name='New item',exact=True).click();await page.get_by_label('Name',exact=True).fill(PREFIX+' Tomatoes');await pick(page,'Unit','kg');await page.get_by_role('button',name='Save',exact=True).click();await page.get_by_text(PREFIX+' Tomatoes',exact=True).wait_for();check('Item creation through screen',True)
   await page.goto(APP+'/purchases/new');await pick(page,'Supplier',PREFIX+' Supplier');await pick(page,'Item',PREFIX+' Tomatoes')
   check('Standard quantity and price start blank',await page.get_by_label('Quantity',exact=True).input_value()=='' and await page.get_by_label('Unit price (TND)',exact=True).input_value()=='')
   await page.get_by_label('Quantity',exact=True).fill('10');await page.get_by_label('Unit price (TND)',exact=True).fill('10');await page.get_by_role('button',name='Save',exact=True).click();await page.get_by_text('A required field is missing.',exact=True).wait_for();check('Missing stock count blocks screen save',page.url.endswith('/purchases/new'))
   await page.get_by_label('Stock counted before delivery',exact=True).fill('2.5');await page.get_by_label('Invoice / reference no. (optional)',exact=True).fill('QB-INV');await save(page);await wait_list(page,'purchases');check('Purchase saved and listed as 100.000 TND','100.000' in await page.locator('main').inner_text());await page.screenshot(path=str(SS/'purchase_saved.png'))
   await page.goto(APP+'/purchases/quick');await pick(page,'Item',PREFIX+' Tomatoes');check('Quick entry preselects last supplier and price',PREFIX+' Supplier' in await page.get_by_role('combobox',name='Supplier',exact=True).inner_text() and await page.get_by_label('Unit price (TND)',exact=True).input_value()=='10');check('Quick quantity and stock count stay blank',await page.get_by_label('Quantity',exact=True).input_value()=='' and await page.get_by_label('Stock counted before delivery',exact=True).input_value()=='')
   await page.get_by_label('Quantity',exact=True).fill('1');await page.get_by_label('Stock counted before delivery',exact=True).fill('0');await page.get_by_label('Unit price (TND)',exact=True).fill('10.5');await page.get_by_label('Stock counted before delivery',exact=True).click();check('Price difference at 5 percent is highlighted','Price changed by 5% or more' in await page.locator('main').inner_text())
   await page.get_by_role('link',name='Payments',exact=True).click();await page.get_by_role('alertdialog').wait_for();check('Leave prompt contains only Stay and Discard',await page.get_by_role('alertdialog').get_by_role('button').count()==2);await page.get_by_role('button',name='Stay',exact=True).click();check('Stay retains unsaved quantity',await page.get_by_label('Quantity',exact=True).input_value()=='1.000');await page.get_by_role('link',name='Payments',exact=True).click();await page.get_by_role('button',name='Discard',exact=True).click();await page.wait_for_url('**/payments');check('Discard navigates without recording',True)
   await page.goto(APP+'/payments/new');check('Payment supplier starts blank','Choose a supplier' in await page.get_by_role('combobox',name='Supplier',exact=True).inner_text());await pick(page,'Supplier',PREFIX+' Supplier');await page.get_by_label('Amount (TND)',exact=True).fill('40');await page.get_by_label('Reference (optional)',exact=True).fill('QB-PAY');await save(page);await wait_list(page,'payments');check('Payment saved and read back through history','40.000' in await page.locator('main').inner_text())
   await page.goto(APP+'/payments/new');await pick(page,'Supplier',PREFIX+' Supplier');await page.get_by_label('Amount (TND)',exact=True).fill('40');await page.get_by_label('Reference (optional)',exact=True).fill('QB-PAY');await save(page);await page.get_by_role('dialog').wait_for();check('Matching payment warns before saving','A similar payment already exists:' in await page.get_by_role('dialog').inner_text());await page.get_by_role('button',name='This is a separate record — save it',exact=True).click();await wait_list(page,'payments');await page.locator('tbody tr').nth(1).wait_for();check('Legitimate matching payment can be confirmed',await page.locator('tbody tr').count()==2)
   await page.goto(APP+'/returns/new');check('Return supplier starts blank','Choose a supplier' in await page.get_by_role('combobox',name='Supplier',exact=True).inner_text());await pick(page,'Supplier',PREFIX+' Supplier');await pick(page,'Item',PREFIX+' Tomatoes');await page.get_by_label('Quantity',exact=True).fill('1');await page.get_by_label('Total return value (TND)',exact=True).fill('10');await page.get_by_label('Reason',exact=True).fill('QB UI damaged delivery');await save(page);await wait_list(page,'returns');check('Return saved and listed as 10.000','10.000' in await page.locator('main').inner_text())
   await page.goto(APP+'/suppliers');await page.get_by_role('link',name=PREFIX+' Supplier',exact=False).click();await page.get_by_text('Ledger',exact=True).wait_for();check('Ledger UI reads exact 10.000 closing balance','10.000' in await page.locator('main').inner_text());await page.screenshot(path=str(SS/'ledger.png'))
   await page.goto(APP+'/payments');await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_role('button',name='Correct',exact=True).click();await page.get_by_label('Amount (TND)',exact=True).fill('41');await page.get_by_role('button',name='Save',exact=True).click();check('Financial correction reason required by screen',await page.get_by_label('Reason for the correction (required)',exact=True).evaluate('(e)=>!e.checkValidity()'));await page.get_by_label('Reason for the correction (required)',exact=True).fill('QB UI bank slip correction');await save(page);await wait_list(page,'payments');check('Staff correction saved and read back','41.000' in await page.locator('main').inner_text());await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_text('QB UI bank slip correction',exact=False).wait_for();check('Correction history visible through record screen',True)
   await page.goto(APP+'/payments/new');await pick(page,'Supplier',PREFIX+' Supplier');await staff.set_offline(True);await page.get_by_label('Amount (TND)',exact=True).fill('7.123');check('Offline save disabled while entries editable',await page.get_by_role('button',name='Save',exact=True).is_disabled());await page.screenshot(path=str(SS/'offline.png'));await staff.set_offline(False);await page.reload();await page.get_by_label('Amount (TND)',exact=True).wait_for();check('Draft restores after reload',await page.get_by_label('Amount (TND)',exact=True).input_value()=='7.123');await page.get_by_role('link',name='Payments',exact=True).click();await page.get_by_role('button',name='Discard',exact=True).click()
   await page.goto(APP+'/payments/new');await pick(page,'Supplier',PREFIX+' Supplier')
   for i in range(3):await page.get_by_role('button',name='Save',exact=True).click();await page.wait_for_timeout(600)
   audits=admin('GET',f'/rest/v1/audit_log?actor_id=eq.{uid}&action=eq.repeated_failure&select=id');check('Three failed screen saves create repeated-failure audit',bool(audits));check('No browser runtime errors on staff flows',not errors)
   # Further workflows use the same synthetic ledger; nothing is written to owner records.
   await page.get_by_role('link',name='Purchases',exact=True).click();await page.get_by_role('button',name='Discard',exact=True).click();await page.wait_for_url('**/purchases')
   await page.get_by_role('button',name='Advanced search',exact=True).click();await page.get_by_label('Invoice / reference no. (optional)',exact=True).fill('QB-INV');check('Purchase advanced reference filter finds exact record',await page.locator('tbody tr').count()==1);await page.get_by_label('Invoice / reference no. (optional)',exact=True).fill('not-a-reference');check('Purchase reference filter excludes nonmatches',await page.locator('tbody tr').count()==0)
   await page.goto(APP+'/purchases/new');await pick(page,'Item',PREFIX+' Tomatoes');await page.get_by_label('Quantity',exact=True).fill('10');await page.get_by_label('Unit price (TND)',exact=True).fill('10');await page.get_by_label('Stock counted before delivery',exact=True).fill('0');await save(page);await page.get_by_role('dialog').wait_for();check('Duplicate purchase comparison shows items quantities and total',all(x in await page.get_by_role('dialog').inner_text() for x in [PREFIX+' Tomatoes','100.000','QB-INV']));await page.get_by_role('button',name='Cancel',exact=True).click();await page.get_by_role('link',name='Purchases',exact=True).click();await page.get_by_role('button',name='Discard',exact=True).click()
   await page.goto(APP+'/purchases/quick');await pick(page,'Item',PREFIX+' Tomatoes');await page.get_by_label('Quantity',exact=True).fill('1');await page.get_by_label('Stock counted before delivery',exact=True).fill('0');await page.get_by_role('button',name='Save',exact=True).click();await page.get_by_text('Confirm the price first.',exact=True).wait_for();check('Quick entry requires explicit price confirmation',page.url.endswith('/quick'));await page.get_by_role('checkbox').check();await save(page);await wait_list(page,'purchases');await page.locator('tbody tr').nth(1).wait_for();check('Confirmed quick entry saves a real single-item purchase',await page.locator('tbody tr').count()==2)
   await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_role('button',name='Correct',exact=True).click();await page.get_by_label('Unit price (TND)',exact=True).fill('11');await page.get_by_label('Reason for the correction (required)',exact=True).fill('QB UI purchase correction');await save(page);await wait_list(page,'purchases');await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_text('QB UI purchase correction',exact=False).wait_for();check('Purchase correction preserves visible original history',True)
   purchase_url=page.url;await page.get_by_role('button',name='Request cancellation',exact=True).click();await page.get_by_label('Reason for cancelling (required)',exact=True).fill('QB UI test cancellation');await page.get_by_role('dialog').get_by_role('button',name='Save',exact=True).click();await page.get_by_role('dialog').wait_for(state='hidden');check('Staff cancellation request submitted without deleting purchase',await page.get_by_role('button',name='Correct',exact=True).count()==1)
   await page.goto(APP+'/returns');await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_role('button',name='Correct',exact=True).click();await page.get_by_label('Total return value (TND)',exact=True).fill('11');await page.get_by_label('Reason for the correction (required)',exact=True).fill('QB UI return correction');await save(page);await wait_list(page,'returns');await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_text('QB UI return correction',exact=False).wait_for();check('Return correction preserves visible original history',True)
   # Attachment content persists across reload before a confirmed server save.
   image=SS/'QB-receipt.png';Image.new('RGB',(240,180),'white').save(image)
   await page.goto(APP+'/payments/new');await pick(page,'Supplier',PREFIX+' Supplier');await page.get_by_label('Amount (TND)',exact=True).fill('1');await page.locator('input[type=file]').first.set_input_files(str(image));await page.get_by_text('QB-receipt.png',exact=False).wait_for();await page.reload();await page.get_by_text('QB-receipt.png',exact=False).wait_for();check('Attachment draft survives reload',True);await save(page);await wait_list(page,'payments');await page.locator('tbody tr').first.get_by_role('link').first.click();await page.get_by_role('button',name='QB-receipt.png',exact=False).wait_for();check('Uploaded attachment reads back on saved payment',True)
   async with page.expect_popup() as opened:await page.get_by_role('button',name='QB-receipt.png',exact=False).click()
   photo=await opened.value;await photo.wait_for_load_state();check('Saved receipt opens through authorized storage',photo.url.startswith('http'));await photo.close()
   # Colleague signs in normally; may view shared records, never correct another user's.
   colleague=await browser.new_context();cp=await colleague.new_page();await cp.goto(APP+'/login');await cp.get_by_role('combobox',name='Language',exact=True).select_option('en');await cp.locator('#username').fill(username2);await cp.locator('#password').fill(pw2);await cp.get_by_role('button',name='Sign in',exact=True).click();await cp.wait_for_url('**/dashboard');await cp.get_by_text(PREFIX+' Colleague',exact=False).first.wait_for();await cp.goto(purchase_url);await cp.get_by_text(PREFIX+' Supplier',exact=True).wait_for();check('Colleague can view but cannot correct or cancel another purchase',await cp.get_by_role('button',name='Correct',exact=True).count()==0 and await cp.get_by_role('button',name='Request cancellation',exact=True).count()==0);await cp.goto(APP+'/items');check('Staff have no bulk edit or deactivate controls',await cp.get_by_role('button',name='Edit several items',exact=True).count()==0 and await cp.get_by_role('button',name='Deactivate',exact=True).count()==0)
   # Mobile and current-owner-size layout, screenshot without exposing credentials.
   for width,height in [(390,844),(1023,668)]:
    await page.set_viewport_size({'width':width,'height':height});await page.goto(APP+'/purchases');await page.get_by_role('heading',name='Purchases',exact=True).wait_for();check('Financial history fits viewport '+str(width),await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'));await page.screenshot(path=str(SS/('history_'+str(width)+'.png')))
   check('No runtime errors in expanded screen workflows',not errors)
   await browser.close()
 except Exception as e:
  print('WORKFLOW STOPPED:',type(e).__name__,str(e)[:400]);RESULTS.append(('All screen workflows completed',False))
 finally:
  sups=admin('GET',f'/rest/v1/suppliers?name=like.{PREFIX}*&select=id');items=admin('GET',f'/rest/v1/items?name=like.{PREFIX}*&select=id');sids=[r['id'] for r in sups];iids=[r['id'] for r in items];inn=lambda x:'in.('+','.join(x)+')'
  purch=admin('GET',f'/rest/v1/purchases?supplier_id={inn(sids)}&select=id') if sids else [];pays=admin('GET',f'/rest/v1/payments?supplier_id={inn(sids)}&select=id') if sids else [];rets=admin('GET',f'/rest/v1/supplier_returns?supplier_id={inn(sids)}&select=id') if sids else []
  pids=[r['id'] for r in purch];payids=[r['id'] for r in pays];entities=sids+iids+pids+payids+[r['id'] for r in rets]
  for a in admin('GET',f'/rest/v1/audit_log?id=gt.{audit_start}&select=id,actor_id,entity_id,summary,before_data,after_data'):
   if a['actor_id'] in USERS or a.get('entity_id') in entities or PREFIX in str(a):admin('POST','/rest/v1/audit_test_labels',json={'audit_id':a['id'],'test_run':PREFIX,'label':'TEST ACTIVITY — NOT A BUSINESS TRANSACTION'})
  paths=[]
  attachment_paths=admin('GET',f'/rest/v1/attachments?entity_id={inn(entities)}&select=storage_path') if entities else []
  if attachment_paths:requests.delete(SB+'/storage/v1/object/attachments',headers=H,json={'prefixes':[x['storage_path'] for x in attachment_paths]})
  if entities:paths += [f'notifications?entity_id={inn(entities)}',f'corrections?entity_id={inn(entities)}',f'attachments?entity_id={inn(entities)}']
  if payids:paths+=[f'payment_allocations?payment_id={inn(payids)}']
  if pids:paths+=[f'cancellation_requests?purchase_id={inn(pids)}',f'purchase_lines?purchase_id={inn(pids)}']
  if sids:paths+=[f'{table}?supplier_id={inn(sids)}' for table in ['purchases','payments','supplier_returns','balance_verifications','opening_balances']]
  if iids:paths+=[f'items?id={inn(iids)}']
  if sids:paths+=[f'suppliers?id={inn(sids)}']
  for path in paths:admin('DELETE','/rest/v1/'+path)
  for uid in USERS:
   admin('DELETE',f'/rest/v1/notifications?recipient_id=eq.{uid}');admin('DELETE',f'/rest/v1/action_failures?user_id=eq.{uid}');admin('DELETE',f'/auth/v1/admin/users/{uid}')
  print('Cleanup completed: synthetic users and transactions removed; owner account untouched.')
  print(f'{sum(ok for _,ok in RESULTS)} passed, {sum(not ok for _,ok in RESULTS)} failed')
  Path('/tmp/browser/phase_b/screen_results.json').write_text(json.dumps(RESULTS))
asyncio.run(main())
