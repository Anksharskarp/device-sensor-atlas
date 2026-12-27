void setup() {
  Serial.begin(115200);
}

void loop() {
  unsigned long t = millis();
  int reading = analogRead(A0);
  Serial.print(t / 1000.0, 3);
  Serial.print(',');
  Serial.println(reading);
  delay(50);
}
