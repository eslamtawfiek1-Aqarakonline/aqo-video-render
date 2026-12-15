K="qwertyuiop[]asdfghjkl;'zxcvnm,./`"
A=list("ضصثقفغعهخحجدشسيبلاتنمكطئءؤرىةوزظذ")
M=dict(zip(K,A)); assert len(K)==len(A)
M.update({'b':'لا','H':'ا','Y':'إ','N':'آ','B':'آ','K':'ن','M':'ة','J':'ت','S':'س','G':'ل','U':'ع','R':'ة','{':'ج','>':'ز',':':'ك','~':'ّ','D':'ي','L':'م','F':'ب','W':'ص','X':'أ','چ':'ة'})
def dec(s):
  r=''.join(M.get(ch,ch) for ch in s).replace('اآ','الأ').replace('ألأ','الأ')
  return ' '.join(r.split())
