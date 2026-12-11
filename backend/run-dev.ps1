$env:DB_URL = "jdbc:postgresql://localhost:5432/office_booking"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "altyn297009"
$env:JWT_SECRET = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.KMUFsIDTnFmyG3nMiGM6H9FNFUROf3wh7SmqJp-QV30"
$env:BOOTSTRAP_MANAGER_EMAIL = "manager@example.com"
$env:BOOTSTRAP_MANAGER_PASSWORD = "Manager#12345"
$env:APP_DEMO_DATA = "true"
$env:APP_DEMO_PASSWORD = "Employee#12345"

Write-Host "JWT_SECRET length:" $env:JWT_SECRET.Length

mvn clean spring-boot:run