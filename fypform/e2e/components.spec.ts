import {test,expect} from '@playwright/test';
test('table search, numeric sorting, pagination and actions work',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/component-preview');
 await expect(page.getByRole('heading',{name:'Interactive component verification'})).toBeVisible({timeout:30000});
 const table=page.getByRole('table',{name:'Test records'});
 await expect(table.locator('tbody tr')).toHaveCount(10);
 await page.getByRole('button',{name:'Next',exact:true}).click();await expect(table.locator('tbody tr').first()).toContainText('Student 11');
 await page.getByRole('button',{name:'Score'}).click();await expect(table.locator('tbody tr').first()).toContainText('Student 1');
 await page.getByRole('button',{name:'Score'}).click();await expect(table.locator('tbody tr').first()).toContainText('Student 32');
 await page.getByRole('button',{name:'Open 32',exact:true}).click();await expect(page.getByText('Opened record 32')).toBeVisible();
 await page.getByLabel('Search table').fill('Student 24');await expect(table.locator('tbody tr')).toHaveCount(1);
 await page.getByLabel('Search table').fill('not-present');await expect(page.getByText('No records match this search.')).toBeVisible();
 await page.getByLabel('Search table').fill('');await page.getByLabel('Rows per page').selectOption('25');await expect(table.locator('tbody tr')).toHaveCount(25);
 await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Reduce dataset'}).click();await expect(table.locator('tbody tr')).toHaveCount(2);await expect(page.getByText('Page 1 of 1')).toBeVisible();
 expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

for(const role of ['student','admin'])test(`${role} sidebar follows tabs and returns to overview`,async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/component-preview?navigation='+role);
 const rail=page.getByRole('navigation',{name:'Workspace sections'});
 const tabs=page.getByRole('navigation',{name:'Fixture workspace pages'});
 await rail.getByRole('link',{name:'Records',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Records content'})).toBeVisible();
 await expect(rail.getByRole('link',{name:'Records',exact:true})).toHaveAttribute('aria-current','page');
 await rail.getByRole('link',{name:'Workspace overview'}).click();
 await expect(page.getByRole('heading',{name:'Overview content'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Records content'})).toBeHidden();
 await expect(rail.getByRole('link',{name:'Workspace overview'})).toHaveAttribute('aria-current','page');
 await tabs.getByRole('button',{name:'Support',exact:true}).click();
 await expect(rail.getByRole('link',{name:'Support',exact:true})).toHaveAttribute('aria-current','page');
 await tabs.getByRole('button',{name:'Overview',exact:true}).click();
 await expect(rail.getByRole('link',{name:'Workspace overview'})).toHaveAttribute('aria-current','page');
 expect(errors).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('advisor section navigation scrolls to the selected section',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/component-preview?navigation=advisor');
 await page.emulateMedia({reducedMotion:'reduce'});
 const rail=page.getByRole('navigation',{name:'Workspace sections'});
 await rail.getByRole('link',{name:'Meeting follow-ups',exact:true}).click();
 await expect(rail.getByRole('link',{name:'Meeting follow-ups',exact:true})).toHaveAttribute('aria-current','page');
 await expect.poll(()=>page.getByRole('heading',{name:'Meeting follow-ups'}).evaluate(element=>element.getBoundingClientRect().top)).toBeLessThan(150);
 await rail.getByRole('link',{name:'Workspace overview'}).click();
 await expect(rail.getByRole('link',{name:'Workspace overview'})).toHaveAttribute('aria-current','page');
 expect(errors).toEqual([]);
});
