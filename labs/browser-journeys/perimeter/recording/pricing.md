### REQUEST ###
```
GET http://127.0.0.1:43172/pricing?sku=WH-100 HTTP/1.1
Accept: application/json
Connection: keep-alive
Host: 127.0.0.1:43172
```

```
```

### RESPONSE ###
```
HTTP/1.1 200 OK
Connection: keep-alive
Content-Type: application/json
Date: Tue\, 01 Dec 2026 23:05:53 GMT
Keep-Alive: timeout=5
```

```json
{
  "amount": 129,
  "currency": "USD"
}
```

### SIGNATURE ###
```
http:host is 127.0.0.1
http:method is GET
http:queryparams:sku is WH-100
http:url is /pricing
```

### METADATA ###
```
direction: OUT
uuid: d9c18fd0-5baa-4c71-ba40-59def342d4dc
ts: 2026-12-01T23:05:53.196947Z
duration: 1ms
elapsed: 18µs
tags: captureMode=proxy, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1515-3-gcfd6d7766, sequence=2, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-01T23:05:53.196947Z","l7protocol":"http","duration":1,"elapsed":"0.000018s","tags":{"captureMode":"proxy","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1515-3-gcfd6d7766","sequence":"2","source":"goproxy"},"uuid":"2cGP0FuqTHG6QFne80LU3A==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/pricing","status":"200","http":{"req":{"url":"/pricing","uri":"/pricing?sku=WH-100","version":"1.1","method":"GET","host":"127.0.0.1:43172"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"MTI3LjAuMC4x","http:method":"R0VU","http:queryparams:sku":"V0gtMTAw","http:url":"L3ByaWNpbmc="},"netinfo":{"id":"2","startTime":"2026-12-01T23:05:53.194812Z","downstream":{"established":"2026-12-01T23:05:53.194812Z","ipAddress":"127.0.0.1","port":53907},"upstream":{"established":"2026-12-01T23:05:53.195026Z","ipAddress":"127.0.0.1","port":43172,"hostname":"127.0.0.1","bytesSent":"18446744073709551615"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
