### REQUEST ###
```
GET http://127.0.0.1:43171/inventory?sku=WH-100 HTTP/1.1
Accept: application/json
Connection: keep-alive
Host: 127.0.0.1:43171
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
  "available": 24
}
```

### SIGNATURE ###
```
http:host is 127.0.0.1
http:method is GET
http:queryparams:sku is WH-100
http:url is /inventory
```

### METADATA ###
```
direction: OUT
uuid: 4f13fb0b-df30-4ad2-ba7f-b4e31dd39e94
ts: 2026-12-01T23:05:53.196864Z
duration: 1ms
elapsed: 21µs
tags: captureMode=proxy, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1515-3-gcfd6d7766, sequence=1, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-01T23:05:53.196864Z","l7protocol":"http","duration":1,"elapsed":"0.000021s","tags":{"captureMode":"proxy","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1515-3-gcfd6d7766","sequence":"1","source":"goproxy"},"uuid":"TxP7C98wStK6f7TjHdOelA==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/inventory","status":"200","http":{"req":{"url":"/inventory","uri":"/inventory?sku=WH-100","version":"1.1","method":"GET","host":"127.0.0.1:43171"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"MTI3LjAuMC4x","http:method":"R0VU","http:queryparams:sku":"V0gtMTAw","http:url":"L2ludmVudG9yeQ=="},"netinfo":{"id":"1","startTime":"2026-12-01T23:05:53.194595Z","downstream":{"established":"2026-12-01T23:05:53.194595Z","ipAddress":"127.0.0.1","port":53906},"upstream":{"established":"2026-12-01T23:05:53.194980Z","ipAddress":"127.0.0.1","port":43171,"hostname":"127.0.0.1","bytesSent":"18446744073709551615"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
