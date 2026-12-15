import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow.parquet as pq, sys, time, os
fs=pfs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'],request_timeout=60,connect_timeout=20)
R='overturemaps-us-west-2/release/2026-11-18.0'
W,E,S,N=30.43,30.585,30.32,30.49
theme,typ,out=sys.argv[1],sys.argv[2],sys.argv[3]
t=time.time()
d=ds.dataset(f'{R}/theme={theme}/type={typ}/',filesystem=fs,format='parquet')
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
cols=[c for c in ['id','geometry','class','subtype','num_floors','height','names','categories'] if c in d.schema.names]
tb=d.to_table(filter=f,columns=cols)
pq.write_table(tb,out); print(out,tb.num_rows,round(time.time()-t),'s')
