import {sampleCountry} from "./studentCountry";
import names from "./cfgs-names.json";
export const cfgsAdvisors = [
  {id:"demo-cfgs-mohd-fadli", name:"Mohd Fadli bin Zakaria"},
  {id:"demo-cfgs-farah-nadiah", name:"Farah Nadiah binti Abdul Kudus"},
  {id:"demo-cfgs-muhd-norizam", name:"Muhd Norizam bin Jamian"},
  {id:"demo-cfgs-wan-nor-iffah", name:"Wan Nor Iffah Hafiza binti Wan Mohd Fathi"},
];

export function cfgsStudent(number: number) {
  const suffix = String(number).padStart(3,"0");
  return {
    id: "AIUCFGS0"+suffix, account:"demo-cfgs-student-"+suffix,
    advisor: cfgsAdvisors[Math.floor((number-1)/20)],
    country: sampleCountry(number),
    name: names[number-1],
    preferredName: names[number-1].split(" ")[0],
    email: "student."+suffix+"@cfgs.example.org",
    programme: number%2 ? "Foundation in Computing" : "Foundation in Arts",
  };
}
