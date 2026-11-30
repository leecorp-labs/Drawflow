// Auto-pan: while a node or a new connection is dragged near the edge of the editor, the canvas moves
// by itself and the dragged node stays under the pointer
export default {
  // Called on each pointer move; the speed grows from 0 at the margin to auto_pan_speed at the edge
  checkAutoPan(x, y) {
    if(!this.auto_pan || !(this.drag || this.connection)) {
      this.stopAutoPan();
      return;
    }
    const rect = this.container.getBoundingClientRect();
    const margin = this.auto_pan_margin;
    const axis = (pos, min, max) => {
      if(pos < min + margin) {
        return -Math.min(1, (min + margin - pos) / margin);
      }
      if(pos > max - margin) {
        return Math.min(1, (pos - (max - margin)) / margin);
      }
      return 0;
    };
    this.auto_pan_vector = { x: axis(x, rect.left, rect.right), y: axis(y, rect.top, rect.bottom) };
    if(!this.auto_pan_vector.x && !this.auto_pan_vector.y) {
      this.stopAutoPan();
    } else if(!this.auto_pan_frame) {
      this.auto_pan_frame = requestAnimationFrame(() => this.autoPanStep());
    }
  },

  autoPanStep() {
    this.auto_pan_frame = null;
    const vector = this.auto_pan_vector;
    if(!vector || !(this.drag || this.connection)) {
      return;
    }
    const dx = Math.round(vector.x * this.auto_pan_speed);
    const dy = Math.round(vector.y * this.auto_pan_speed);
    if(dx || dy) {
      this.setCanvasPosition(this.canvas_x - dx, this.canvas_y - dy);
      this.auto_panned = true;
      if(this.drag) {
        this.dragNodes(-dx / this.zoom, -dy / this.zoom);
      }
      if(this.connection && this.last_pointer) {
        this.updateConnection(this.last_pointer.x, this.last_pointer.y);
      }
    }
    this.auto_pan_frame = requestAnimationFrame(() => this.autoPanStep());
  },

  stopAutoPan() {
    if(this.auto_pan_frame) {
      cancelAnimationFrame(this.auto_pan_frame);
    }
    this.auto_pan_frame = null;
    this.auto_pan_vector = null;
  },
};
