import React, { useMemo, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileImage,
  FolderTree,
  Gamepad2,
  Layers,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  createGameObjectFromEngineNode,
  ENGINE_NODE_TREE,
  FLAT_ENGINE_NODES,
  getEngineNodeDomainBadge,
  type EngineNodeDefinition,
  type FlattenedEngineNode,
} from '../../services/EngineNodeTreeService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { EngineNodeDomain } from '../../types/object';

interface AddNodeTreePickerProps {
  parentObjectId?: string | null;
  onAddedNode?: () => void;
  defaultDomainFilter?: 'all' | EngineNodeDomain;
}

function getDomainIcon(domain: EngineNodeDomain) {
  switch (domain) {
    case '3d':
      return Box;
    case '2d':
      return FileImage;
    case 'ui_control':
      return Gamepad2;
    case 'viewport_window':
      return LayoutGrid;
    case 'canvas_utility':
    default:
      return Cpu;
  }
}

export const AddNodeTreePicker: React.FC<AddNodeTreePickerProps> = React.memo(({
  parentObjectId = null,
  onAddedNode,
  defaultDomainFilter = 'all',
}) => {
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const addObject = useSceneStore((s) => s.addObject);
  const selectObject = useSceneStore((s) => s.selectObject);
  const showToast = useRuntimeStore((s) => s.showToast);

  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<'all' | EngineNodeDomain>(defaultDomainFilter);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('node_root');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => ({
    node_root: true,
    node_viewport: true,
    node_window: true,
    node_3d_root: true,
    node_skeleton_modifier_3d: true,
    node_collision_object_3d: true,
    node_physics_body_3d: true,
    node_visual_instance_3d: true,
    node_geometry_instance_3d: true,
    node_csg_shape_3d: true,
    node_light_3d: true,
    node_canvas_item: true,
    node_2d_root: true,
    node_collision_object_2d: true,
    node_physics_body_2d: true,
    node_control_root: true,
    node_container: true,
    node_box_container: true,
    node_base_button: true,
    node_button: true,
    node_range: true,
    node_scroll_bar: true,
    node_slider: true,
    node_inspector: true,
    node_canvas_layer: true,
    node_animation_mixer: true,
  }));

  const parentObj = useMemo(
    () =>
      parentObjectId
        ? activeScene.objects.find((o) => o.id === parentObjectId) || null
        : null,
    [activeScene.objects, parentObjectId]
  );

  const flatNodeMap = useMemo(() => {
    const map = new Map<string, FlattenedEngineNode>();
    for (const item of FLAT_ENGINE_NODES) {
      map.set(item.id, item);
    }
    return map;
  }, []);

  const selectedFlatNode = useMemo(
    () => flatNodeMap.get(selectedNodeId) || FLAT_ENGINE_NODES[0],
    [flatNodeMap, selectedNodeId]
  );

  const filteredFlatNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FLAT_ENGINE_NODES.filter((item) => {
      if (domainFilter !== 'all' && item.domain !== domainFilter) {
        return false;
      }
      if (!q) return true;
      const matchName = item.nodeClass.toLowerCase().includes(q);
      const matchAlias = item.aliases?.some((a) => a.toLowerCase().includes(q));
      const matchDesc = item.description.toLowerCase().includes(q);
      const matchPath = item.categoryPath.some((p) => p.toLowerCase().includes(q));
      return Boolean(matchName || matchAlias || matchDesc || matchPath);
    });
  }, [searchQuery, domainFilter]);

  const handleToggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    if (expand) {
      for (const item of FLAT_ENGINE_NODES) {
        if (item.children && item.children.length > 0) {
          next[item.id] = true;
        }
      }
    } else {
      next.node_root = true;
    }
    setExpandedIds(next);
  };

  const handleCreateNode = (node: FlattenedEngineNode, stageOnly = false) => {
    try {
      const existingCount = activeScene.objects.filter(
        (o) => o.nodeClass === node.nodeClass || o.name.startsWith(node.nodeClass)
      ).length;

      const createdObj = createGameObjectFromEngineNode(
        node,
        activeScene.type,
        existingCount,
        parentObj?.id || null,
        { stagedOnly: stageOnly }
      );

      addObject(createdObj);
      selectObject(createdObj.id);
      showToast(
        parentObj
          ? `Added "${createdObj.name}" (${node.nodeClass}) inside "${parentObj.name}".`
          : stageOnly
          ? `Staged "${createdObj.name}" (${node.nodeClass}) — drag onto viewport to place.`
          : `Added "${createdObj.name}" (${node.nodeClass}) to ${activeScene.name}.`
      );
      onAddedNode?.();
    } catch {
      showToast('Failed to add node cleanly.');
    }
  };

  const renderTreeBranch = (nodeDef: EngineNodeDefinition, depth = 0): React.ReactNode => {
    const flatItem = flatNodeMap.get(nodeDef.id);
    if (!flatItem) return null;

    const hasChildren = Boolean(nodeDef.children && nodeDef.children.length > 0);
    const isExpanded = Boolean(expandedIds[nodeDef.id]);
    const isSelected = selectedNodeId === nodeDef.id;
    const badge = getEngineNodeDomainBadge(nodeDef.domain);
    const DomainIcon = getDomainIcon(nodeDef.domain);

    const matchesFilter =
      domainFilter === 'all' ||
      nodeDef.domain === domainFilter ||
      nodeDef.id === 'node_root' ||
      nodeDef.id === 'node_canvas_item';

    return (
      <div key={nodeDef.id} className="select-none">
        {matchesFilter && (
          <div
            onClick={() => setSelectedNodeId(nodeDef.id)}
            onDoubleClick={() => handleCreateNode(flatItem, false)}
            style={{ paddingLeft: `${Math.min(depth * 14, 112) + 8}px` }}
            className={`group flex items-center justify-between gap-2 py-1.5 pr-2 rounded-lg cursor-pointer transition-colors border ${
              isSelected
                ? 'bg-blue-600/25 border-blue-500/60 text-white'
                : 'border-transparent hover:bg-[#182032] text-slate-200'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => handleToggleExpand(nodeDef.id, e)}
                  className="p-0.5 rounded hover:bg-slate-700/60 text-slate-400 hover:text-white shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}

              <DomainIcon
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: nodeDef.previewColor }}
              />

              <span className="text-xs font-semibold truncate">{nodeDef.nodeClass}</span>

              <span
                className={`px-1.5 py-0.2 rounded border text-[9px] font-bold shrink-0 ${badge.badgeClass}`}
              >
                {badge.shortLabel}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreateNode(flatItem, false);
                }}
                className="px-2 py-0.5 rounded bg-blue-600/25 hover:bg-blue-600 border border-blue-500/40 text-[10px] font-semibold text-blue-200 hover:text-white flex items-center gap-1"
              >
                <Plus className="w-2.5 h-2.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        )}

        {hasChildren && isExpanded && (
          <div className="space-y-0.5">
            {nodeDef.children!.map((child) => renderTreeBranch(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-[480px] max-h-[72vh] text-slate-200">
      {/* Top Search & Domain Filter Bar */}
      <div className="p-3.5 bg-[#0E131E] border-b border-[#212A3E] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-white">
              Complete 2D, Node2D, Control/UI, Buttons/Sliders &amp; Node3D Tree ({FLAT_ENGINE_NODES.length} Nodes)
            </span>
          </div>

          {parentObj ? (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300">
              Parent Target: {parentObj.name} ({parentObj.nodeClass || parentObj.type})
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/35 text-[11px] text-blue-300">
              Target Scene: {activeScene.name} ({activeScene.type.toUpperCase()})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[220px] flex items-center gap-2 bg-[#090C14] border border-[#263149] rounded-xl px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any node (e.g., Node3D, SkeletonModifier3D, FABRIK3D, CSGBox3D, Node2D, Control, HSlider, VirtualJoystick, HInspector)..."
              className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[10px] text-slate-400 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleExpandAll(true)}
              className="px-2.5 py-1.5 rounded-lg bg-[#161D2C] hover:bg-[#1E273B] border border-[#28334C] text-[11px] text-slate-300"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => handleExpandAll(false)}
              className="px-2.5 py-1.5 rounded-lg bg-[#161D2C] hover:bg-[#1E273B] border border-[#28334C] text-[11px] text-slate-300"
            >
              Collapse
            </button>
          </div>
        </div>

        {/* Scope Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All Nodes (${FLAT_ENGINE_NODES.length})` },
            {
              id: '3d',
              label: `3D · Node3D (${FLAT_ENGINE_NODES.filter((n) => n.domain === '3d').length})`,
            },
            {
              id: '2d',
              label: `2D · CanvasItem & Node2D (${FLAT_ENGINE_NODES.filter((n) => n.domain === '2d').length})`,
            },
            {
              id: 'ui_control',
              label: `UI · Control, Buttons, Sliders & Containers (${FLAT_ENGINE_NODES.filter((n) => n.domain === 'ui_control').length})`,
            },
            {
              id: 'viewport_window',
              label: `Viewport & Window (${FLAT_ENGINE_NODES.filter((n) => n.domain === 'viewport_window').length})`,
            },
            {
              id: 'canvas_utility',
              label: `Animation, Audio, Net & Utility (${FLAT_ENGINE_NODES.filter((n) => n.domain === 'canvas_utility').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDomainFilter(tab.id as 'all' | EngineNodeDomain)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                domainFilter === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#151B29] text-slate-400 hover:text-white border border-[#232D42]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Body: Left Interactive Node Tree / Search Results + Right Node Inspector Details */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Tree or Filtered Search Results */}
        <div className="lg:col-span-7 overflow-y-auto gpu-scroll p-3 border-r border-[#1F273A] space-y-1">
          {searchQuery.trim() ? (
            filteredFlatNodes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No nodes matched &quot;{searchQuery}&quot;. Try another class name or switch filter to All Nodes.
              </div>
            ) : (
              filteredFlatNodes.map((item) => {
                const badge = getEngineNodeDomainBadge(item.domain);
                const DomainIcon = getDomainIcon(item.domain);
                const isSelected = selectedNodeId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedNodeId(item.id)}
                    onDoubleClick={() => handleCreateNode(item, false)}
                    className={`flex items-center justify-between gap-2 p-2 rounded-xl cursor-pointer border transition-colors ${
                      isSelected
                        ? 'bg-blue-600/25 border-blue-500/60 text-white'
                        : 'bg-[#131926] border-[#212A3E] hover:border-blue-500/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <DomainIcon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: item.previewColor }}
                        />
                        <span className="text-xs font-bold text-white truncate">
                          {item.nodeClass}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded border text-[9px] font-bold shrink-0 ${badge.badgeClass}`}
                        >
                          {badge.shortLabel}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">
                        {item.categoryPath.join(' → ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCreateNode(item, false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold text-white shrink-0 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Node</span>
                    </button>
                  </div>
                );
              })
            )
          ) : (
            ENGINE_NODE_TREE.map((rootNode) => renderTreeBranch(rootNode, 0))
          )}
        </div>

        {/* Right Node Details & Create Actions */}
        <div className="lg:col-span-5 p-4 bg-[#101521] overflow-y-auto flex flex-col justify-between gap-4">
          {selectedFlatNode && (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${
                      getEngineNodeDomainBadge(selectedFlatNode.domain).badgeClass
                    }`}
                  >
                    {getEngineNodeDomainBadge(selectedFlatNode.domain).label}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1.5">
                    {selectedFlatNode.nodeClass}
                  </h3>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Inherits: {selectedFlatNode.categoryPath.join(' → ')}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#151C2C] border border-[#24304B] space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>What This Node Does &amp; Where It Works</span>
                </div>
                <div className="text-xs font-semibold text-white">
                  {selectedFlatNode.roleSummary}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedFlatNode.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-lg bg-[#0C101A] border border-[#1E273B]">
                  <span className="text-slate-400 block text-[10px]">Scene Scope</span>
                  <span className="font-semibold text-white">
                    {selectedFlatNode.domain === '3d'
                      ? '3D Scene (Node3D)'
                      : selectedFlatNode.domain === '2d'
                      ? '2D Scene (Node2D)'
                      : selectedFlatNode.domain === 'ui_control'
                      ? '2D & 3D HUD / UI Control'
                      : 'Universal (2D & 3D)'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0C101A] border border-[#1E273B]">
                  <span className="text-slate-400 block text-[10px]">Parent Class</span>
                  <span className="font-semibold text-cyan-300">
                    {selectedFlatNode.parentClass}
                  </span>
                </div>
              </div>

              {selectedFlatNode.children && selectedFlatNode.children.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Direct Child Sub-Nodes ({selectedFlatNode.children.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                    {selectedFlatNode.children.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setExpandedIds((prev) => ({
                            ...prev,
                            [selectedFlatNode.id]: true,
                          }));
                          setSelectedNodeId(ch.id);
                        }}
                        className="px-2 py-1 rounded-md bg-[#172033] hover:bg-blue-600/30 border border-[#283655] text-[11px] text-slate-200"
                      >
                        {ch.nodeClass}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {selectedFlatNode && (
            <div className="space-y-2 pt-3 border-t border-[#1F283D]">
              <button
                type="button"
                onClick={() => handleCreateNode(selectedFlatNode, false)}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white flex items-center justify-center gap-2 shadow-lg"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {parentObj
                    ? `Add ${selectedFlatNode.nodeClass} inside "${parentObj.name}"`
                    : `Add ${selectedFlatNode.nodeClass} to Scene`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCreateNode(selectedFlatNode, true)}
                className="w-full py-2 px-3 rounded-xl bg-[#172033] hover:bg-[#1F2B44] border border-[#2A3959] text-xs font-semibold text-cyan-200 flex items-center justify-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Stage in Hierarchy List (Drag to Screen)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
