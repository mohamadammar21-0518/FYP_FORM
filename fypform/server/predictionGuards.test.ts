import { it,expect } from 'vitest';
import { publicPrediction } from './publicPrediction';
it('refuses mismatched sheet identity and duplicated course entries',async()=>{
 const course={code:'CS101',name:'Computing',grade:'A'};
 expect((await publicPrediction('Semester 2',{'2025/2026 Semester 1':{studentId:'AIU00000002',cgpa:'3',courses:[course]}},'AIU00000001')).probability).toBeNull();
 expect((await publicPrediction('Semester 2',{'2025/2026 Semester 1':{cgpa:'3',courses:[course,course]}})).probability).toBeNull();
});
