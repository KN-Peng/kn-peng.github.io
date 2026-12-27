// Inputs request a page, never a fractional resting position.
export class Paging {
  constructor(index = 0, end = 4) {
    this.end = end;
    this.position = this.page = index;
    this.flight = null;
    this.lastWheel = -Infinity;
    this.amount = 0;
    this.latched = false;
    this.lastImpulse = 0;
  }
  request(to, now, duration = 1080) {
    const page = Math.max(0, Math.min(this.end, Math.round(to)));
    if (page === this.page) return false;
    this.page = page;
    if (duration <= 0) this.settle();
    else {
      this.flight = {from:this.position, start:now, duration, progress:0};
    }
    return true;
  }
  advance(now) {
    if (!this.flight) return false;
    const {from,start,duration} = this.flight;
    const u = Math.max(0, (now - start) / duration);
    if (u >= 1) this.settle();
    else {
      this.flight.progress = u;
      this.position = from + (this.page - from)*u;
    }
    return true;
  }
  settle() {
    this.position = this.page;
    this.flight = null;
  }
  // Treat inertial deltas as part of the original trackpad stroke.
  wheel(dy,now,duration) {
    if (!dy) return false;
    const gap = now - this.lastWheel;
    const flip = Math.sign(this.lastImpulse) !== Math.sign(dy);
    const fresh = Math.abs(dy)>18 && Math.abs(dy)>Math.abs(this.lastImpulse)*2.5;
    if (gap>165 || flip || (fresh && !this.flight)) {
      this.latched = false;
      this.amount = 0;
    }
    this.lastImpulse = dy;
    this.lastWheel = now;
    if (this.flight || this.latched) {
      this.latched = true;
      return false;
    }
    this.amount += dy;
    if (Math.abs(this.amount) < 28) return false;
    this.latched = true;
    return this.request(this.page + Math.sign(this.amount),now,duration);
  }
  swipe(dx,dy,elapsed,height,now,duration) {
    if (this.flight || Math.abs(dy) < Math.abs(dx)*1.2) return false;
    const distance = Math.abs(dy);
    if (distance < Math.min(62,height*.08) && (distance<24 || distance/Math.max(1,elapsed)<.38)) return false;
    return this.request(this.page - Math.sign(dy),now,duration);
  }
}
