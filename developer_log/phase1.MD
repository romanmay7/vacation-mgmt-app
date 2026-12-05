
# Should return JWT + user object
curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@company.com","password":"Password123!"}'

(base) romanmayersyahoo.com@Romans-MacBook-Pro Projects % curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@company.com","password":"Password123!"}'
{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0NWZhMDVlMS0wOWZhLTQzZWEtOTMzMi1iNzJlZjAyMDk3ODciLCJyb2xlIjoiUkVRVUVTVEVSIiwiaWF0IjoxNzk2NDg3MDAwLCJleHAiOjE3OTY1MzAyMDB9.Jz-E5LvQOtzs1Hpwd6Yg6UbqlvwD86N4Z26G9nJtXfk","user":{"id":"45fa05e1-09fa-43ea-9332-b72ef0209787","name":"Alice Nguyen","email":"alice@company.com","role":"REQUESTER","annualAllowanceDays":20,"createdAt":"2026-12-05T16:04:04.908Z"}}%                                                                                   
(base) romanmayersyahoo.com@Romans-MacBook-Pro Projects % 

# Should return 401 without token
curl -i http://localhost:3000/api/auth/me

(base) romanmayersyahoo.com@Romans-MacBook-Pro Projects % curl -i http://localhost:3000/api/auth/me
HTTP/1.1 401 Unauthorized
Content-Type: application/json
Access-Control-Allow-Methods: OPTIONS,GET,POST,PUT,DELETE
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Headers: Content-Type,X-Amz-Date,Authorization,X-Api-Key,x-requested-with
Access-Control-Max-Age: 2592000
Access-Control-Allow-Credentials: true
Date: Sat, 05 Dec 2026 16:08:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
{"error":"Missing Authorization header"}%  


