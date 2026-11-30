// Creating, drawing and removing connections
export default {
  validateConnection(id_output, id_input, output_class, input_class) {
    if(typeof this.connection_validator !== 'function') {
      return true;
    }
    return this.connection_validator({ output_id: id_output.toString(), input_id: id_input.toString(), output_class: output_class, input_class: input_class }) !== false;
  },

  drawConnection(ele) {
    var connection = document.createElementNS('http://www.w3.org/2000/svg',"svg");
    this.connection_ele = connection;
    var path = document.createElementNS('http://www.w3.org/2000/svg',"path");
    path.classList.add("main-path");
    path.setAttributeNS(null, 'd', '');
    // path.innerHTML = 'a';
    connection.classList.add("connection");
    connection.appendChild(path);
    this.precanvas.appendChild(connection);
    this.updateConnectionArrows(connection);
    var id_output = ele.parentElement.parentElement.id.slice(5);
    var output_class = ele.classList[1];
    this.dispatch('connectionStart', { output_id: id_output, output_class:  output_class });

  },

  updateConnection(eX, eY) {
    var path = this.connection_ele.children[0];

    const start = this.portAnchor(this.ele_selected.closest('.drawflow-node'), this.ele_selected.classList[1]);
    var line_x = start.x;
    var line_y = start.y;

    var x = eX * ( this.precanvas.clientWidth / (this.precanvas.clientWidth * this.zoom)) - (this.precanvas.getBoundingClientRect().x *  ( this.precanvas.clientWidth / (this.precanvas.clientWidth * this.zoom)) );
    var y = eY * ( this.precanvas.clientHeight / (this.precanvas.clientHeight * this.zoom)) - (this.precanvas.getBoundingClientRect().y *  ( this.precanvas.clientHeight / (this.precanvas.clientHeight * this.zoom)) );

    var curvature = this.curvature;
    var lineCurve = this.createCurvature(line_x, line_y, x, y, curvature, 'openclose');
    path.setAttributeNS(null, 'd', lineCurve);

  },

  addConnection(id_output, id_input, output_class, input_class) {
    id_output = this.nodeKey(id_output);
    id_input = this.nodeKey(id_input);
    var nodeOneModule = this.getModuleFromNodeId(id_output);
    var nodeTwoModule = this.getModuleFromNodeId(id_input);
    if(nodeOneModule === nodeTwoModule) {

      var dataNode = this.getNodeFromId(id_output);
      var exist = false;
      for(var checkOutput in dataNode.outputs[output_class].connections){
        var connectionSearch = dataNode.outputs[output_class].connections[checkOutput]
        if(connectionSearch.node == id_input && connectionSearch.output == input_class) {
            exist = true;
        }
      }
      // Check connection exist
      if(exist === false && this.validateConnection(id_output, id_input, output_class, input_class)) {
        //Create Connection
        this.drawflow.drawflow[nodeOneModule].data[id_output].outputs[output_class].connections.push( {"node": id_input.toString(), "output": input_class});
        this.drawflow.drawflow[nodeOneModule].data[id_input].inputs[input_class].connections.push( {"node": id_output.toString(), "input": output_class});

        if(this.module === nodeOneModule) {
        //Draw connection
          var connection = document.createElementNS('http://www.w3.org/2000/svg',"svg");
          var path = document.createElementNS('http://www.w3.org/2000/svg',"path");
          path.classList.add("main-path");
          path.setAttributeNS(null, 'd', '');
          // path.innerHTML = 'a';
          connection.classList.add("connection");
          connection.classList.add("node_in_node-"+id_input);
          connection.classList.add("node_out_node-"+id_output);
          connection.classList.add(output_class);
          connection.classList.add(input_class);
          connection.classList.add(...this.connectionClassesFromNode(id_output));
          connection.appendChild(path);
          this.precanvas.appendChild(connection);
          this.updateConnectionNodes('node-'+id_output);
          this.updateConnectionNodes('node-'+id_input);
        }

        this.dispatch('connectionCreated', { output_id: id_output, input_id: id_input, output_class:  output_class, input_class: input_class});
      }
    }
  },

  firstInputClass(id) {
    const inputs = Object.keys(this.drawflow.drawflow[this.getModuleFromNodeId(id)].data[id].inputs);
    return inputs.length === 0 ? false : inputs[0];
  },

  connectionClassesFromNode(id) {
    const dataNode = this.drawflow.drawflow[this.module].data[id];
    if(!dataNode || typeof dataNode.class !== 'string') {
      return [];
    }
    return dataNode.class.split(' ').filter(name => name !== '').map(name => 'connection-'+name);
  },

  connectionTargetAt(e_pos_x, e_pos_y) {
    const ele = document.elementFromPoint(e_pos_x, e_pos_y);
    if(!ele || !this.container.contains(ele)) {
      return null;
    }
    const node = ele.closest(".drawflow-node");
    if(!node || node === this.ele_selected.parentElement.parentElement) {
      return null;
    }
    // Dropping connects only on an input (a dot or a content port), or anywhere on the node with force_first_input
    const target = this.connectionInputAt(ele);
    if(!target || target.input_class === false) {
      return null;
    }
    return node;
  },

  setConnectionTarget(node) {
    if(this.connection_target === node) {
      return;
    }
    if(this.connection_target) {
      this.connection_target.classList.remove(this.connection_target_class);
    }
    if(node) {
      node.classList.add(this.connection_target_class);
    }
    this.connection_target = node;
  },

  // Removes one connection from both sides of the data. Ids are compared as text: imported data may use numbers
  removeConnectionData(moduleName, id_output, output_class, id_input, input_class) {
    const data = this.drawflow.drawflow[moduleName].data;
    const outputs = data[id_output] && data[id_output].outputs[output_class] ? data[id_output].outputs[output_class].connections : [];
    const index_out = outputs.findIndex(item => String(item.node) === String(id_input) && item.output === input_class);
    if(index_out > -1) {
      outputs.splice(index_out, 1);
    }
    const inputs = data[id_input] && data[id_input].inputs[input_class] ? data[id_input].inputs[input_class].connections : [];
    const index_in = inputs.findIndex(item => String(item.node) === String(id_output) && item.input === output_class);
    if(index_in > -1) {
      inputs.splice(index_in, 1);
    }
    this.removeOrphanLabels();
  },

  canRemoveConnection(id_output, id_input, output_class, input_class) {
    return typeof this.connection_remove_validator !== 'function'
      || this.connection_remove_validator({ output_id: String(id_output), input_id: String(id_input), output_class: output_class, input_class: input_class }) !== false;
  },

  removeConnection() {
    if(this.connection_selected != null) {
      var listclass = this.connection_selected.parentElement.classList;
      if(!this.canRemoveConnection(listclass[2].slice(14), listclass[1].slice(13), listclass[3], listclass[4])) {
        return false;
      }
      this.connection_selected.parentElement.remove();
      this.removeConnectionData(this.module, listclass[2].slice(14), listclass[3], listclass[1].slice(13), listclass[4]);
      this.dispatch('connectionRemoved', { output_id: listclass[2].slice(14), input_id: listclass[1].slice(13), output_class: listclass[3], input_class: listclass[4] } );
      this.connection_selected = null;
    }
  },

  removeSingleConnection(id_output, id_input, output_class, input_class, force = false) {
    id_output = this.nodeKey(id_output);
    id_input = this.nodeKey(id_input);
    if(!force && !this.canRemoveConnection(id_output, id_input, output_class, input_class)) {
      return false;
    }
    var nodeOneModule = this.getModuleFromNodeId(id_output);
    var nodeTwoModule = this.getModuleFromNodeId(id_input);
    if(nodeOneModule === nodeTwoModule) {
      // Check nodes in same module.

      // Check connection exist
      var exists = this.drawflow.drawflow[nodeOneModule].data[id_output].outputs[output_class].connections.findIndex(function(item,i) {
        return item.node == id_input && item.output === input_class
      });
      if(exists > -1) {

        if(this.module === nodeOneModule) {
          // In same module with view.
          this.container.querySelector('.connection.node_in_node-'+id_input+'.node_out_node-'+id_output+'.'+output_class+'.'+input_class).remove();
        }

        this.removeConnectionData(nodeOneModule, id_output, output_class, id_input, input_class);

        this.dispatch('connectionRemoved', { output_id: id_output, input_id: id_input, output_class:  output_class, input_class: input_class});
        return true;

      } else {
        return false;
      }
    } else {
      return false;
    }
  },

  removeConnectionNodeId(id) {
    id = this.nodeElementId(id);
    const elems = this.container.querySelectorAll(`.node_out_${id}, .node_in_${id}`);
    for(var i = elems.length-1; i >= 0; i--) {
      var listclass = elems[i].classList;
      elems[i].remove();
      this.removeConnectionData(this.module, listclass[2].slice(14), listclass[3], listclass[1].slice(13), listclass[4]);
      this.dispatch('connectionRemoved', { output_id: listclass[2].slice(14), input_id: listclass[1].slice(13), output_class: listclass[3], input_class: listclass[4] } );
    }
  },
};
