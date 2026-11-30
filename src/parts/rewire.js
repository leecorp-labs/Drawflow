// Moving a connection to other ports or nodes, keeping its label and reroute points
const KEYS = ['output_id', 'input_id', 'output_class', 'input_class'];

export default {
  // from: { output_id, input_id, output_class, input_class } of an existing connection; to: the keys that change.
  // Both sides of the data are updated. Returns false when the connection or the new ports do not exist, the
  // new connection already exists, or a validator refuses (connection_remove_validator, connection_validator)
  updateSingleConnection(from, to) {
    const source = {};
    const target = {};
    KEYS.forEach(key => {
      source[key] = key.endsWith('_id') ? this.nodeKey(from[key]) : from[key];
      const value = to[key] !== undefined ? to[key] : from[key];
      target[key] = key.endsWith('_id') ? this.nodeKey(value) : value;
    });
    if(KEYS.every(key => source[key] === target[key])) {
      return false;
    }
    const connection = this.connectionData(source.output_id, source.input_id, source.output_class, source.input_class);
    const moduleName = this.getModuleFromNodeId(source.output_id);
    if(!connection || this.getModuleFromNodeId(target.output_id) !== moduleName || this.getModuleFromNodeId(target.input_id) !== moduleName) {
      return false;
    }
    const data = this.drawflow.drawflow[moduleName].data;
    if(!data[target.output_id].outputs[target.output_class] || !data[target.input_id].inputs[target.input_class]) {
      return false;
    }
    if(this.connectionData(target.output_id, target.input_id, target.output_class, target.input_class)
      || !this.canRemoveConnection(source.output_id, source.input_id, source.output_class, source.input_class)
      || !this.validateConnection(target.output_id, target.input_id, target.output_class, target.input_class)) {
      return false;
    }
    const points = connection.points;
    const label = connection.label;
    this.removeSingleConnection(source.output_id, source.input_id, source.output_class, source.input_class, true);
    this.addConnection(target.output_id, target.input_id, target.output_class, target.input_class);
    const moved = this.connectionData(target.output_id, target.input_id, target.output_class, target.input_class);
    if(points && points.length) {
      moved.points = points;
      if(this.reroute && moduleName === this.module) {
        this.redrawReroutePoints(target.output_id, target.input_id, target.output_class, target.input_class, points);
        this.updateConnectionNodes('node-' + target.output_id);
      }
    }
    if(label) {
      this.setConnectionLabel(target.output_id, target.input_id, target.output_class, target.input_class, label);
    }
    this.dispatch('connectionUpdated', { from: source, to: target });
    return true;
  },
};
