/*
 * Study: Pilot01 (CDISC eSubmission-Benchmark)
 * Defect ID: SEED01
 * Expected log signature: 0 ERROR, 0 WARNING, all NOTEs informational
 * Input: ADSL.xpt (SHA-256: d32e7fd617cd74ad1d3071a2f8d8c41fa68cf0636fe924addb4464ae6da5b8ca)
 * Purpose: Clean run — reads ADSL, counts ITTFL='Y', writes summary.
 */
%let _root = %sysget(_ROOT);
%let adsl = &_root/bench-program/track1-pilot01/external/eSubmission-Benchmark/05_adam/datasets/adsl.xpt;
%let out = &_root/bench-program/track1-pilot01/sas-artifacts/sas/seed01_out.xpt;

libname adam xport "&adsl" access=readonly;

data work.s01out;
    set adam.adsl;
    where ITTFL = 'Y';
    keep STUDYID USUBJID SUBJID ITTFL TRT01PN AGE SEX;
run;

proc means data=work.s01out n mean std;
    var AGE;
    class TRT01PN;
run;

libname outlib xport "&out";
data outlib.s01out;
    set work.s01out;
run;
