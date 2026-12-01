### REQUEST ###
```
GET http://127.0.0.1:43173/delivery-options?sku=WH-100 HTTP/1.1
Accept: application/json
Connection: keep-alive
Host: 127.0.0.1:43173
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
  "estimate": "2 business days"
}
```

### SIGNATURE ###
```
http:host is 127.0.0.1
http:method is GET
http:queryparams:sku is WH-100
http:url is /delivery-options
```

### METADATA ###
```
direction: OUT
uuid: d798a83e-3c51-4c6c-b273-b8928f9d8ccb
ts: 2026-12-01T23:05:53.19698Z
duration: 1ms
elapsed: 23µs
tags: captureMode=proxy, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1515-3-gcfd6d7766, sequence=3, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-01T23:05:53.196980Z","l7protocol":"http","duration":1,"elapsed":"0.000023s","tags":{"captureMode":"proxy","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1515-3-gcfd6d7766","sequence":"3","source":"goproxy"},"uuid":"15ioPjxRTGyyc7iSj52Myw==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/delivery-options","status":"200","http":{"req":{"url":"/delivery-options","uri":"/delivery-options?sku=WH-100","version":"1.1","method":"GET","host":"127.0.0.1:43173"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"MTI3LjAuMC4x","http:method":"R0VU","http:queryparams:sku":"V0gtMTAw","http:url":"L2RlbGl2ZXJ5LW9wdGlvbnM="},"netinfo":{"id":"3","startTime":"2026-12-01T23:05:53.194813Z","downstream":{"established":"2026-12-01T23:05:53.194813Z","ipAddress":"127.0.0.1","port":53908},"upstream":{"established":"2026-12-01T23:05:53.195024Z","ipAddress":"127.0.0.1","port":43173,"hostname":"127.0.0.1","bytesSent":"18446744073709551615"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
