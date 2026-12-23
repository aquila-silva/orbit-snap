export default class TimingSystem {
  static isHit(satelliteAngle, targetAngle, toleranceRadians) {
    const diff = Math.atan2(
      Math.sin(satelliteAngle - targetAngle),
      Math.cos(satelliteAngle - targetAngle),
    );
    return Math.abs(diff) <= toleranceRadians;
  }

  static randomSafeAngle(
    satelliteAngle,
    minimumDistanceRadians,
    random = Math.random,
  ) {
    const circle = Math.PI * 2;
    const normalizedAngle = ((satelliteAngle % circle) + circle) % circle;
    const safeArc = circle - minimumDistanceRadians * 2;
    return normalizedAngle + minimumDistanceRadians + random() * safeArc;
  }
}
