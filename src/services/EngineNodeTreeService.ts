import { createGameObjectFromAsset } from './AssetService';
import type {
  ColliderShape,
  EngineNodeConfig,
  EngineNodeDomain,
  GameObject,
  ObjectLayer,
  ObjectType,
} from '../types/object';

export interface EngineNodeDefinition {
  id: string;
  nodeClass: string;
  aliases?: string[];
  domain: EngineNodeDomain;
  mappedObjectType: ObjectType;
  previewColor: string;
  description: string;
  roleSummary: string;
  stagedByDefault?: boolean;
  defaultCollider?: ColliderShape;
  defaultGravity?: boolean;
  defaultLayer?: ObjectLayer;
  children?: EngineNodeDefinition[];
}

export interface FlattenedEngineNode extends EngineNodeDefinition {
  parentClass: string;
  categoryPath: string[];
  depth: number;
}

/**
 * Complete, unabbreviated Godot-style 2D / 3D / UI Control / Viewport / Canvas / Utility Node Tree
 * for Dark Create.
 */
export const ENGINE_NODE_TREE: EngineNodeDefinition[] = [
  {
    id: 'node_root',
    nodeClass: 'Node',
    domain: 'canvas_utility',
    mappedObjectType: 'logic_node',
    previewColor: '#94A3B8',
    description: 'Base class for all scene objects, hierarchy containers, and game scripts.',
    roleSummary: 'Universal root/container node (works in both 2D & 3D).',
    children: [
      // ============================================================================
      // 1. VIEWPORT, WINDOW, SUBVIEWPORT & DIALOG / POPUP HIERARCHY
      // ============================================================================
      {
        id: 'node_viewport',
        nodeClass: 'Viewport',
        domain: 'viewport_window',
        mappedObjectType: 'logic_node',
        previewColor: '#38BDF8',
        description: 'Base viewport node that renders 2D/3D worlds and routes input events.',
        roleSummary: 'Viewport surface container for Windows & SubViewports.',
        children: [
          {
            id: 'node_window',
            nodeClass: 'Window',
            domain: 'viewport_window',
            mappedObjectType: 'hud_element',
            previewColor: '#0EA5E9',
            description: 'Floating or embedded window container for dialogs, popups, and sub-screens.',
            roleSummary: 'UI Window container on HUD/Canvas.',
            stagedByDefault: false,
            children: [
              {
                id: 'node_accept_dialog',
                nodeClass: 'AcceptDialog',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#0284C7',
                description: 'Base dialog box with title, message text, and an OK confirmation button.',
                roleSummary: 'Interactive alert/accept dialog box on screen.',
                children: [
                  {
                    id: 'node_confirmation_dialog',
                    nodeClass: 'ConfirmationDialog',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#2563EB',
                    description: 'Dialog box with OK and Cancel buttons for user confirmation prompts.',
                    roleSummary: 'Yes/No or OK/Cancel modal dialog.',
                    children: [
                      {
                        id: 'node_file_dialog',
                        nodeClass: 'FileDialog',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#4F46E5',
                        description: 'Dialog for browsing, picking, opening, or saving project/device files.',
                        roleSummary: 'Interactive file browser & picker dialog.',
                      },
                    ],
                  },
                ],
              },
              {
                id: 'node_popup',
                nodeClass: 'Popup',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#6366F1',
                description: 'Base modal/floating popup container that closes when clicked outside.',
                roleSummary: 'Floating overlay popup container.',
                children: [
                  {
                    id: 'node_popup_menu',
                    nodeClass: 'PopupMenu',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#8B5CF6',
                    description: 'Context menu / dropdown list of selectable commands, icons, and shortcuts.',
                    roleSummary: 'Interactive dropdown / context menu.',
                  },
                  {
                    id: 'node_popup_panel',
                    nodeClass: 'PopupPanel',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#A855F7',
                    description: 'Floating popup container with a styled background panel for custom UI controls.',
                    roleSummary: 'Styled floating popup card.',
                  },
                ],
              },
            ],
          },
          {
            id: 'node_sub_viewport',
            nodeClass: 'SubViewport',
            domain: 'viewport_window',
            mappedObjectType: 'logic_node',
            previewColor: '#06B6D4',
            description: 'Isolated secondary 2D/3D render target for minimaps, split-screen, or PiP cameras.',
            roleSummary: 'Secondary render viewport (Minimap / RenderTexture).',
          },
        ],
      },

      // ============================================================================
      // 2. COMPLETE NODE3D HIERARCHY (3D SCENE NODES)
      // ============================================================================
      {
        id: 'node_3d_root',
        nodeClass: 'Node3D',
        domain: '3d',
        mappedObjectType: 'cube',
        previewColor: '#F43F5E',
        description: 'Base 3D spatial object with 3D Position, Rotation, Scale, and Visibility.',
        roleSummary: '3D Transform root for all 3D models, physics, lights & cameras.',
        defaultLayer: '3D',
        children: [
          // 2A. SkeletonModifier3D & Inverse Kinematics (IK)
          {
            id: 'node_skeleton_modifier_3d',
            nodeClass: 'SkeletonModifier3D',
            aliases: ['SkeletonModified3D'],
            domain: '3d',
            mappedObjectType: 'character_3d',
            previewColor: '#FB7185',
            description: 'Base node that modifies 3D Skeleton bone poses, constraints, and IK chains.',
            roleSummary: '3D Skeleton bone pose & IK modifier.',
            children: [
              {
                id: 'node_bone_constraint_3d',
                nodeClass: 'BoneConstraint3D',
                aliases: ['BoneConstant3D'],
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#F43F5E',
                description: 'Applies directional, rotational, or transform constraints between 3D bones.',
                roleSummary: '3D bone constraint solver.',
                children: [
                  {
                    id: 'node_aim_modifier_3d',
                    nodeClass: 'AimModifier3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#E11D48',
                    description: 'Rotates a 3D bone to aim directly toward a target 3D node or enemy.',
                    roleSummary: '3D bone aim-at-target modifier.',
                  },
                  {
                    id: 'node_convert_transform_modifier_3d',
                    nodeClass: 'ConvertTransformModifier3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#BE123C',
                    description: 'Maps translation/rotation/scale from one bone into another bone axis.',
                    roleSummary: '3D bone transform conversion modifier.',
                  },
                  {
                    id: 'node_copy_transform_modifier_3d',
                    nodeClass: 'CopyTransformModifier3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#F43F5E',
                    description: 'Copies position, rotation, or scale from a reference 3D bone or target.',
                    roleSummary: '3D bone transform copy modifier.',
                  },
                ],
              },
              {
                id: 'node_bone_twist_disabler_3d',
                nodeClass: 'BoneTwistDisabler3D',
                aliases: ['BoneTwistDisappear3D'],
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#FB7185',
                description: 'Prevents unnatural wrist/forearm/ankle roll twisting on 3D character skeletons.',
                roleSummary: '3D bone roll/twist lock modifier.',
              },
              {
                id: 'node_ik_modifier_3d',
                nodeClass: 'IKModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#EC4899',
                description: 'Base Inverse Kinematics solver for 3D character limbs, spines, and tentacles.',
                roleSummary: '3D Inverse Kinematics (IK) base solver.',
                children: [
                  {
                    id: 'node_chain_ik_3d',
                    nodeClass: 'ChainIK3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#DB2777',
                    description: 'Multi-bone chain IK solver for arms, legs, tails, and mechanical linkages.',
                    roleSummary: 'Multi-bone 3D Chain IK solver.',
                    children: [
                      {
                        id: 'node_iterate_ik_3d',
                        nodeClass: 'IterateIK3D',
                        aliases: ['IntertIK3D'],
                        domain: '3d',
                        mappedObjectType: 'character_3d',
                        previewColor: '#BE185D',
                        description: 'Iterative convergence IK solver supporting CCDIK, FABRIK, and Jacobian IK.',
                        roleSummary: 'Iterative 3D IK chain solver.',
                        children: [
                          {
                            id: 'node_ccdik_3d',
                            nodeClass: 'CCDIK3D',
                            domain: '3d',
                            mappedObjectType: 'character_3d',
                            previewColor: '#F472B6',
                            description: 'Cyclic Coordinate Descent 3D IK solver for fast joint-by-joint aiming.',
                            roleSummary: '3D Cyclic Coordinate Descent IK.',
                          },
                          {
                            id: 'node_fabrik_3d',
                            nodeClass: 'FABRIK3D',
                            aliases: ['FAPRIK3D'],
                            domain: '3d',
                            mappedObjectType: 'character_3d',
                            previewColor: '#EC4899',
                            description: 'Forward And Backward Reaching Inverse Kinematics for natural 3D limbs.',
                            roleSummary: '3D Forward/Backward Reaching IK.',
                          },
                          {
                            id: 'node_jacobian_ik_3d',
                            nodeClass: 'JacobianIK3D',
                            aliases: ['ChockBenIK3D', 'TrackIK3D'],
                            domain: '3d',
                            mappedObjectType: 'character_3d',
                            previewColor: '#DB2777',
                            description: 'Jacobian matrix transpose/damped least squares 3D IK solver for precision rigs.',
                            roleSummary: '3D Jacobian matrix precision IK.',
                          },
                        ],
                      },
                      {
                        id: 'node_spline_ik_3d',
                        nodeClass: 'SplineIK3D',
                        domain: '3d',
                        mappedObjectType: 'chain_curtain',
                        previewColor: '#C084FC',
                        description: 'Aligns a 3D bone chain smoothly along a curved Path3D / Bezier spline.',
                        roleSummary: '3D Spline/Curve bone chain IK.',
                      },
                    ],
                  },
                  {
                    id: 'node_two_bone_ik_3d',
                    nodeClass: 'TwoBoneIK3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#F43F5E',
                    description: 'Analytical 2-bone IK solver for shoulder-elbow-hand and hip-knee-foot rigs.',
                    roleSummary: '3D Arm & Leg Two-Bone IK solver.',
                  },
                ],
              },
              {
                id: 'node_limit_angular_velocity_modifier_3d',
                nodeClass: 'LimitAngularVelocityModifier3D',
                aliases: ['LimitationAngleVelocityModifier3D'],
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#FB7185',
                description: 'Caps maximum angular rotation speed of 3D skeleton bones per frame.',
                roleSummary: '3D bone angular speed limiter.',
              },
              {
                id: 'node_look_at_modifier_3d',
                nodeClass: 'LookAtModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#F43F5E',
                description: 'Rotates head, eyes, or turret bone smoothly to look at a target 3D object.',
                roleSummary: '3D head/eye look-at target modifier.',
              },
              {
                id: 'node_modifier_bone_target_3d',
                nodeClass: 'ModifierBoneTarget3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#FDA4AF',
                description: 'Exposes a specific 3D bone transform as a target for IK or attachments.',
                roleSummary: '3D bone transform target pin.',
              },
              {
                id: 'node_physical_bone_simulator_3d',
                nodeClass: 'PhysicalBoneSimulator3D',
                aliases: ['PhysicsBoneSimulator3D'],
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#F97316',
                description: 'Simulates physical collision and dynamics across PhysicalBone3D skeleton chains.',
                roleSummary: '3D Physical bone physics simulator.',
              },
              {
                id: 'node_retarget_modifier_3d',
                nodeClass: 'RetargetModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#EC4899',
                description: 'Retargets 3D skeletal animations live from one humanoid skeleton to another.',
                roleSummary: '3D Skeleton animation retargeter.',
              },
              {
                id: 'node_ragdoll_modifier_3d',
                nodeClass: 'RagdollModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#EF4444',
                description: 'Blends between keyframe animation and full 3D ragdoll physics on impact.',
                roleSummary: '3D Ragdoll physics blend modifier.',
              },
              {
                id: 'node_skeleton_ik_3d',
                nodeClass: 'SkeletonIK3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#F43F5E',
                description: 'Full-body 3D skeleton IK node with pole target and magnet vector support.',
                roleSummary: '3D Full-body Skeleton IK node.',
              },
              {
                id: 'node_spring_bone_simulator_3d',
                nodeClass: 'SpringBoneSimulator3D',
                domain: '3d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#A855F7',
                description: 'Secondary spring physics for hair, capes, chains, cloth, and accessories in 3D.',
                roleSummary: '3D Secondary spring physics (hair/cloth/chains).',
              },
              {
                id: 'node_xr_body_modifier_3d',
                nodeClass: 'XRBodyModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#06B6D4',
                description: 'Drives a 3D character skeleton from full-body XR / VR tracking data.',
                roleSummary: '3D VR/XR full-body avatar tracker.',
              },
              {
                id: 'node_xr_hand_modifier_3d',
                nodeClass: 'XRHandModifier3D',
                domain: '3d',
                mappedObjectType: 'character_3d',
                previewColor: '#22D3EE',
                description: 'Drives 3D hand and finger bones from OpenXR optical hand-tracking.',
                roleSummary: '3D VR/XR finger & hand bone tracker.',
              },
            ],
          },

          // 2B. CollisionObject3D, PhysicsBody3D & Area3D
          {
            id: 'node_collision_object_3d',
            nodeClass: 'CollisionObject3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#F59E0B',
            description: 'Base node for all 3D physics collision bodies and trigger areas.',
            roleSummary: '3D Collision & Physics base node.',
            defaultCollider: 'box',
            children: [
              {
                id: 'node_physics_body_3d',
                nodeClass: 'PhysicsBody3D',
                domain: '3d',
                mappedObjectType: 'box_3d',
                previewColor: '#D97706',
                description: 'Base class for solid 3D physics bodies affected by collisions and forces.',
                roleSummary: '3D solid physics body base.',
                defaultCollider: 'box',
                children: [
                  {
                    id: 'node_static_body_3d',
                    nodeClass: 'StaticBody3D',
                    domain: '3d',
                    mappedObjectType: 'box_3d',
                    previewColor: '#64748B',
                    description: 'Immovable 3D collider body for floors, walls, buildings, and terrain.',
                    roleSummary: '3D Static immovable collider (walls/floors).',
                    defaultCollider: 'box',
                    defaultGravity: false,
                    children: [
                      {
                        id: 'node_animatable_body_3d',
                        nodeClass: 'AnimatableBody3D',
                        aliases: ['AnimationBody3D'],
                        domain: '3d',
                        mappedObjectType: 'road_3d',
                        previewColor: '#38BDF8',
                        description: 'Moving 3D platform/door moved by script or animation that pushes characters.',
                        roleSummary: '3D Moving platform / animated collider.',
                        defaultCollider: 'box',
                      },
                    ],
                  },
                  {
                    id: 'node_character_body_3d',
                    nodeClass: 'CharacterBody3D',
                    domain: '3d',
                    mappedObjectType: 'character_3d',
                    previewColor: '#2563EB',
                    description: 'Script-controlled 3D player/NPC physics body with ground snap and slide collision.',
                    roleSummary: '3D Player / Character controller body.',
                    defaultCollider: 'capsule',
                    defaultGravity: true,
                  },
                  {
                    id: 'node_rigid_body_3d',
                    nodeClass: 'RigidBody3D',
                    domain: '3d',
                    mappedObjectType: 'box_3d',
                    previewColor: '#F59E0B',
                    description: 'Dynamic 3D physics body driven by gravity, mass, impulses, and Hard/Soft physics.',
                    roleSummary: '3D Dynamic gravity & impulse physics body.',
                    defaultCollider: 'box',
                    defaultGravity: true,
                    children: [
                      {
                        id: 'node_vehicle_body_3d',
                        nodeClass: 'VehicleBody3D',
                        domain: '3d',
                        mappedObjectType: 'car_3d',
                        previewColor: '#EF4444',
                        description: '3D physics vehicle chassis supporting engine force, brakes, steering, and wheels.',
                        roleSummary: '3D Drivable car/truck physics chassis.',
                        defaultCollider: 'box',
                        defaultGravity: true,
                      },
                    ],
                  },
                  {
                    id: 'node_physical_bone_3d',
                    nodeClass: 'PhysicalBone3D',
                    aliases: ['PhysicsBone3D'],
                    domain: '3d',
                    mappedObjectType: 'capsule_3d',
                    previewColor: '#FB923C',
                    description: 'Physics-simulated 3D bone collider for ragdoll limbs and articulated hitboxes.',
                    roleSummary: '3D Ragdoll bone collider segment.',
                    defaultCollider: 'capsule',
                    defaultGravity: true,
                  },
                ],
              },
              {
                id: 'node_area_3d',
                nodeClass: 'Area3D',
                domain: '3d',
                mappedObjectType: 'jump_pad_3d',
                previewColor: '#10B981',
                description: '3D trigger volume that detects overlapping bodies/areas and applies local gravity/audio.',
                roleSummary: '3D Trigger zone & overlap detector.',
                defaultCollider: 'box',
              },
            ],
          },

          // 2C. VisualInstance3D, GeometryInstance3D, CSG, Lights, Particles & GI
          {
            id: 'node_visual_instance_3d',
            nodeClass: 'VisualInstance3D',
            domain: '3d',
            mappedObjectType: 'cube',
            previewColor: '#EC4899',
            description: 'Base class for all visible 3D nodes that can be culled and rendered by the GPU.',
            roleSummary: '3D Visual renderable base node.',
            children: [
              {
                id: 'node_geometry_instance_3d',
                nodeClass: 'GeometryInstance3D',
                domain: '3d',
                mappedObjectType: 'cube',
                previewColor: '#F43F5E',
                description: 'Base node for 3D meshes, CSG shapes, 3D sprites, and 3D labels with material & shadow settings.',
                roleSummary: '3D Geometry & material render node.',
                children: [
                  {
                    id: 'node_sprite_base_3d',
                    nodeClass: 'SpriteBase3D',
                    aliases: ['SpriteBased3D'],
                    domain: '3d',
                    mappedObjectType: 'media_3d',
                    previewColor: '#38BDF8',
                    description: 'Base 2D texture quad rendered inside 3D world space with billboard modes.',
                    roleSummary: '3D Billboard texture quad base.',
                    children: [
                      {
                        id: 'node_animated_sprite_3d',
                        nodeClass: 'AnimatedSprite3D',
                        aliases: ['AnimationSprite3D'],
                        domain: '3d',
                        mappedObjectType: 'media_3d',
                        previewColor: '#06B6D4',
                        description: 'Frame-animated 2D sprite sheet billboard placed inside a 3D scene.',
                        roleSummary: '3D Frame-animated sprite billboard.',
                      },
                      {
                        id: 'node_sprite_3d',
                        nodeClass: 'Sprite3D',
                        domain: '3d',
                        mappedObjectType: 'media_3d',
                        previewColor: '#22D3EE',
                        description: 'Single 2D image/texture card displayed in 3D space.',
                        roleSummary: '3D Texture image plane.',
                      },
                    ],
                  },
                  {
                    id: 'node_csg_shape_3d',
                    nodeClass: 'CSGShape3D',
                    domain: '3d',
                    mappedObjectType: 'cube',
                    previewColor: '#8B5CF6',
                    description: 'Constructive Solid Geometry 3D shape supporting boolean Union, Intersection & Subtraction.',
                    roleSummary: '3D Boolean CSG modeling shape.',
                    defaultCollider: 'box',
                    children: [
                      {
                        id: 'node_csg_combiner_3d',
                        nodeClass: 'CSGCombiner3D',
                        domain: '3d',
                        mappedObjectType: 'environment_3d',
                        previewColor: '#A855F7',
                        description: 'Groups multiple CSG 3D primitives together into a single boolean composite mesh.',
                        roleSummary: '3D CSG boolean group combiner.',
                      },
                      {
                        id: 'node_csg_primitive_3d',
                        nodeClass: 'CSGPrimitive3D',
                        domain: '3d',
                        mappedObjectType: 'cube',
                        previewColor: '#7C3AED',
                        description: 'Base geometric primitive for 3D CSG level prototyping.',
                        roleSummary: '3D CSG geometric primitive base.',
                        children: [
                          {
                            id: 'node_csg_box_3d',
                            nodeClass: 'CSGBox3D',
                            domain: '3d',
                            mappedObjectType: 'box_3d',
                            previewColor: '#F59E0B',
                            description: '3D CSG Box primitive for rooms, corridors, walls, and doorways.',
                            roleSummary: '3D CSG Box / Room block.',
                            defaultCollider: 'box',
                          },
                          {
                            id: 'node_csg_cylinder_3d',
                            nodeClass: 'CSGCylinder3D',
                            domain: '3d',
                            mappedObjectType: 'capsule_3d',
                            previewColor: '#06B6D4',
                            description: '3D CSG Cylinder / Cone primitive for pillars, towers, and pipes.',
                            roleSummary: '3D CSG Cylinder / Pillar.',
                            defaultCollider: 'capsule',
                          },
                          {
                            id: 'node_csg_mesh_3d',
                            nodeClass: 'CSGMesh3D',
                            domain: '3d',
                            mappedObjectType: 'cube',
                            previewColor: '#6366F1',
                            description: 'Custom 3D mesh resource used as a boolean CSG brush.',
                            roleSummary: '3D CSG Custom Mesh brush.',
                          },
                          {
                            id: 'node_csg_polygon_3d',
                            nodeClass: 'CSGPolygon3D',
                            domain: '3d',
                            mappedObjectType: 'road_3d',
                            previewColor: '#10B981',
                            description: 'Extrudes a 2D polygon along a straight depth, spin, or 3D Path.',
                            roleSummary: '3D Extruded CSG Polygon / Ramp.',
                          },
                          {
                            id: 'node_csg_sphere_3d',
                            nodeClass: 'CSGSphere3D',
                            domain: '3d',
                            mappedObjectType: 'sphere',
                            previewColor: '#38BDF8',
                            description: '3D CSG Sphere primitive with configurable radial/ring segments.',
                            roleSummary: '3D CSG Sphere / Dome.',
                            defaultCollider: 'sphere',
                          },
                          {
                            id: 'node_csg_torus_3d',
                            nodeClass: 'CSGTorus3D',
                            domain: '3d',
                            mappedObjectType: 'sphere',
                            previewColor: '#EC4899',
                            description: '3D CSG Torus / Ring primitive with configurable inner and outer radius.',
                            roleSummary: '3D CSG Torus / Portal ring.',
                            defaultCollider: 'sphere',
                          },
                        ],
                      },
                    ],
                  },
                  {
                    id: 'node_gpu_particles_3d_geo',
                    nodeClass: 'GPUParticles3D',
                    aliases: ['GPUPractical3D'],
                    domain: '3d',
                    mappedObjectType: 'smoke_box',
                    previewColor: '#94A3B8',
                    description: 'GPU-accelerated 3D particle emitter for fire, smoke, sparks, magic, and weather.',
                    roleSummary: '3D GPU Particle emitter.',
                  },
                  {
                    id: 'node_cpu_particles_3d',
                    nodeClass: 'CPUParticles3D',
                    domain: '3d',
                    mappedObjectType: 'smoke_box',
                    previewColor: '#CBD5E1',
                    description: 'CPU-driven 3D particle emitter compatible across all mobile devices.',
                    roleSummary: '3D CPU Particle emitter.',
                  },
                  {
                    id: 'node_label_3d',
                    nodeClass: 'Label3D',
                    domain: '3d',
                    mappedObjectType: 'text_3d',
                    previewColor: '#38BDF8',
                    description: 'Renders crisp 3D text floating in world space with outline and billboard options.',
                    roleSummary: '3D Floating world-space text label.',
                  },
                  {
                    id: 'node_mesh_instance_3d',
                    nodeClass: 'MeshInstance3D',
                    domain: '3d',
                    mappedObjectType: 'cube',
                    previewColor: '#3B82F6',
                    description: 'Primary 3D mesh node that renders 3D geometry with PBR materials and shadows.',
                    roleSummary: '3D PBR Mesh render node.',
                    defaultCollider: 'box',
                    children: [
                      {
                        id: 'node_soft_body_3d',
                        nodeClass: 'SoftBody3D',
                        domain: '3d',
                        mappedObjectType: 'chain_curtain',
                        previewColor: '#A855F7',
                        description: 'Deformable 3D soft-body cloth/jelly mesh with pinned vertices and wind simulation.',
                        roleSummary: '3D Deformable cloth & soft-body mesh.',
                      },
                    ],
                  },
                  {
                    id: 'node_multi_mesh_instance_3d',
                    nodeClass: 'MultiMeshInstance3D',
                    aliases: ['MultiInstance3D'],
                    domain: '3d',
                    mappedObjectType: 'grass_3d',
                    previewColor: '#22C55E',
                    description: 'Hardware-instanced 3D mesh renderer capable of drawing thousands of grass/trees in one call.',
                    roleSummary: '3D Hardware-instanced batch mesh (foliage/crowds).',
                  },
                ],
              },
              {
                id: 'node_light_3d',
                nodeClass: 'Light3D',
                domain: '3d',
                mappedObjectType: 'light_point',
                previewColor: '#FBBF24',
                description: 'Base class for 3D light sources casting illumination and real-time shadows.',
                roleSummary: '3D Light source base.',
                children: [
                  {
                    id: 'node_area_light_3d',
                    nodeClass: 'AreaLight3D',
                    domain: '3d',
                    mappedObjectType: 'light_hemi',
                    previewColor: '#FDE047',
                    description: 'Soft rectangular/surface 3D area light for studio and interior illumination.',
                    roleSummary: '3D Soft surface Area Light.',
                  },
                  {
                    id: 'node_directional_light_3d',
                    nodeClass: 'DirectionalLight3D',
                    domain: '3d',
                    mappedObjectType: 'light_directional',
                    previewColor: '#FBBF24',
                    description: 'Infinite parallel 3D sunlight/moonlight casting full-scene directional shadows.',
                    roleSummary: '3D Sun / Directional shadow light.',
                  },
                  {
                    id: 'node_omni_light_3d',
                    nodeClass: 'OmniLight3D',
                    domain: '3d',
                    mappedObjectType: 'light_point',
                    previewColor: '#F59E0B',
                    description: '360-degree omnidirectional 3D point light bulb with distance attenuation.',
                    roleSummary: '3D 360° Point / Omni light.',
                  },
                  {
                    id: 'node_spot_light_3d',
                    nodeClass: 'SpotLight3D',
                    domain: '3d',
                    mappedObjectType: 'light_spot',
                    previewColor: '#FDE047',
                    description: 'Cone-shaped 3D spotlight for flashlights, streetlamps, and stage beams.',
                    roleSummary: '3D Cone SpotLight.',
                  },
                ],
              },
              {
                id: 'node_decal_3d',
                nodeClass: 'Decal',
                domain: '3d',
                mappedObjectType: 'plane',
                previewColor: '#F472B6',
                description: 'Projects textures (bullet holes, tire tracks, graffiti, puddles) onto 3D surfaces.',
                roleSummary: '3D Surface projection decal.',
              },
              {
                id: 'node_fog_volume_3d',
                nodeClass: 'FogVolume',
                domain: '3d',
                mappedObjectType: 'smoke_box',
                previewColor: '#94A3B8',
                description: 'Localized 3D volumetric fog/mist region with density and color controls.',
                roleSummary: '3D Volumetric fog region.',
              },
              {
                id: 'node_gpu_particles_attractor_3d',
                nodeClass: 'GPUParticlesAttractor3D',
                aliases: ['GPUPracticalAttractor3D'],
                domain: '3d',
                mappedObjectType: 'sphere',
                previewColor: '#38BDF8',
                description: 'Pulls or repels nearby 3D GPU particles toward a force field volume.',
                roleSummary: '3D Particle magnet/attractor base.',
                children: [
                  {
                    id: 'node_gpu_particles_attractor_box_3d',
                    nodeClass: 'GPUParticlesAttractorBox3D',
                    domain: '3d',
                    mappedObjectType: 'box_3d',
                    previewColor: '#0EA5E9',
                    description: 'Box-shaped 3D force field that attracts or repels GPU particles.',
                    roleSummary: '3D Box particle attractor.',
                  },
                  {
                    id: 'node_gpu_particles_attractor_sphere_3d',
                    nodeClass: 'GPUParticlesAttractorSphere3D',
                    domain: '3d',
                    mappedObjectType: 'sphere',
                    previewColor: '#38BDF8',
                    description: 'Spherical 3D gravity well that pulls or pushes GPU particles radially.',
                    roleSummary: '3D Sphere particle attractor.',
                  },
                  {
                    id: 'node_gpu_particles_attractor_vector_field_3d',
                    nodeClass: 'GPUParticlesAttractorVectorField3D',
                    domain: '3d',
                    mappedObjectType: 'smoke_box',
                    previewColor: '#06B6D4',
                    description: '3D 3D-texture vector flow field that swirls GPU particles along wind currents.',
                    roleSummary: '3D Vector wind flow particle field.',
                  },
                ],
              },
              {
                id: 'node_gpu_particles_collision_3d',
                nodeClass: 'GPUParticlesCollision3D',
                aliases: ['GPUPracticalCollision3D'],
                domain: '3d',
                mappedObjectType: 'box_3d',
                previewColor: '#F59E0B',
                description: 'Base 3D collision volume that causes GPU particles to bounce or slide.',
                roleSummary: '3D Particle collision deflector base.',
                children: [
                  {
                    id: 'node_gpu_particles_collision_box_3d',
                    nodeClass: 'GPUParticlesCollisionBox3D',
                    domain: '3d',
                    mappedObjectType: 'box_3d',
                    previewColor: '#D97706',
                    description: 'Box-shaped 3D deflector for GPU particles.',
                    roleSummary: '3D Box particle collider.',
                  },
                  {
                    id: 'node_gpu_particles_collision_height_field_3d',
                    nodeClass: 'GPUParticlesCollisionHeightField3D',
                    domain: '3d',
                    mappedObjectType: 'plane',
                    previewColor: '#10B981',
                    description: 'Heightmap terrain collider that catches falling 3D rain, snow, and sparks.',
                    roleSummary: '3D Heightfield terrain particle collider.',
                  },
                  {
                    id: 'node_gpu_particles_collision_sdf_3d',
                    nodeClass: 'GPUParticlesCollisionSDF3D',
                    domain: '3d',
                    mappedObjectType: 'environment_3d',
                    previewColor: '#8B5CF6',
                    description: 'Signed Distance Field baked 3D volume for complex mesh particle collisions.',
                    roleSummary: '3D SDF mesh particle collider.',
                  },
                  {
                    id: 'node_gpu_particles_collision_sphere_3d',
                    nodeClass: 'GPUParticlesCollisionSphere3D',
                    domain: '3d',
                    mappedObjectType: 'sphere',
                    previewColor: '#38BDF8',
                    description: 'Spherical 3D deflector shield for GPU particles.',
                    roleSummary: '3D Sphere particle collider.',
                  },
                ],
              },
              {
                id: 'node_lightmap_gi_3d',
                nodeClass: 'LightmapGI',
                domain: '3d',
                mappedObjectType: 'light_ambient',
                previewColor: '#FDE047',
                description: 'Baked global illumination lightmapper for high-FPS realistic indirect 3D lighting.',
                roleSummary: '3D Baked Global Illumination controller.',
              },
              {
                id: 'node_occluder_instance_3d',
                nodeClass: 'OccluderInstance3D',
                aliases: ['OscillatorInstance3D'],
                domain: '3d',
                mappedObjectType: 'box_3d',
                previewColor: '#475569',
                description: 'Occlusion culling blocker that hides unseen 3D geometry behind walls to boost FPS.',
                roleSummary: '3D Occlusion culling FPS booster.',
              },
              {
                id: 'node_openxr_visibility_mask_3d',
                nodeClass: 'OpenXRVisibilityMask',
                domain: '3d',
                mappedObjectType: 'plane',
                previewColor: '#06B6D4',
                description: 'Masks out non-visible peripheral headset lens pixels in OpenXR VR rendering.',
                roleSummary: '3D VR Headset lens visibility mask.',
              },
              {
                id: 'node_reflection_probe_3d',
                nodeClass: 'ReflectionProbe',
                domain: '3d',
                mappedObjectType: 'mirror_3d',
                previewColor: '#38BDF8',
                description: 'Captures local 3D environment cubemap reflections for shiny metals, cars, and glass.',
                roleSummary: '3D Local environment reflection probe.',
              },
              {
                id: 'node_root_motion_view_3d',
                nodeClass: 'RootMotionView',
                domain: '3d',
                mappedObjectType: 'plane',
                previewColor: '#A855F7',
                description: 'Visualizes 3D character root-motion floor grid displacement during animation.',
                roleSummary: '3D Animation root-motion floor visualizer.',
              },
              {
                id: 'node_visible_on_screen_notifier_3d',
                nodeClass: 'VisibleOnScreenNotifier3D',
                domain: '3d',
                mappedObjectType: 'box_3d',
                previewColor: '#EC4899',
                description: 'Detects when its 3D bounding box enters or exits the active Camera3D frustum.',
                roleSummary: '3D Camera frustum visibility detector.',
                children: [
                  {
                    id: 'node_visible_on_screen_enabler_3d',
                    nodeClass: 'VisibleOnScreenEnabler3D',
                    domain: '3d',
                    mappedObjectType: 'box_3d',
                    previewColor: '#F43F5E',
                    description: 'Automatically pauses 3D animations/physics when the object is off-screen.',
                    roleSummary: '3D Off-screen auto-pause optimizer.',
                  },
                ],
              },
              {
                id: 'node_voxel_gi_3d',
                nodeClass: 'VoxelGI',
                domain: '3d',
                mappedObjectType: 'light_hemi',
                previewColor: '#F59E0B',
                description: 'Real-time voxel-based 3D Global Illumination and emissive bounce lighting.',
                roleSummary: '3D Real-time Voxel Global Illumination.',
              },
            ],
          },

          // 2D. Direct Node3D Audio, Camera, Joints, Paths, Navigation & XR nodes
          {
            id: 'node_audio_listener_3d',
            nodeClass: 'AudioListener3D',
            domain: '3d',
            mappedObjectType: 'audio_sfx',
            previewColor: '#10B981',
            description: 'Defines the 3D spatial ear position for stereo panning and Doppler attenuation.',
            roleSummary: '3D Spatial audio ear listener.',
          },
          {
            id: 'node_audio_stream_player_3d',
            nodeClass: 'AudioStreamPlayer3D',
            domain: '3d',
            mappedObjectType: 'audio_sfx',
            previewColor: '#34D399',
            description: 'Positional 3D sound emitter with distance falloff, cone directivity, and reverb.',
            roleSummary: '3D Positional sound effect / music emitter.',
          },
          {
            id: 'node_bone_attachment_3d',
            nodeClass: 'BoneAttachment3D',
            domain: '3d',
            mappedObjectType: 'box_3d',
            previewColor: '#FB7185',
            description: 'Attaches 3D weapons, helmets, or props directly onto an animated Skeleton3D bone.',
            roleSummary: '3D Weapon/Prop bone socket attachment.',
          },
          {
            id: 'node_camera_3d',
            nodeClass: 'Camera3D',
            domain: '3d',
            mappedObjectType: 'camera_3d',
            previewColor: '#3B82F6',
            description: '3D perspective/orthographic camera node with FOV, near/far clip, and target follow.',
            roleSummary: '3D Scene Camera node.',
            children: [
              {
                id: 'node_xr_camera_3d',
                nodeClass: 'XRCamera3D',
                domain: '3d',
                mappedObjectType: 'camera_main',
                previewColor: '#06B6D4',
                description: 'Stereoscopic 3D VR/AR headset camera tracked automatically by XROrigin3D.',
                roleSummary: '3D VR/AR Headset tracked camera.',
              },
            ],
          },
          {
            id: 'node_collision_polygon_3d',
            nodeClass: 'CollisionPolygon3D',
            domain: '3d',
            mappedObjectType: 'road_3d',
            previewColor: '#F59E0B',
            description: 'Extruded 2D polygon collider shape for custom 3D physics bodies and triggers.',
            roleSummary: '3D Custom polygon collider shape.',
            defaultCollider: 'box',
          },
          {
            id: 'node_collision_shape_3d',
            nodeClass: 'CollisionShape3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#FBBF24',
            description: '3D Box, Sphere, Capsule, or Cylinder collision shape for PhysicsBody3D and Area3D.',
            roleSummary: '3D Collider shape (Box/Capsule/Sphere).',
            defaultCollider: 'capsule',
          },
          {
            id: 'node_joint_3d',
            nodeClass: 'Joint3D',
            domain: '3d',
            mappedObjectType: 'chain_curtain',
            previewColor: '#A855F7',
            description: 'Base 3D mechanical physics joint connecting two PhysicsBody3D nodes.',
            roleSummary: '3D Physics constraint joint base.',
            children: [
              {
                id: 'node_cone_twist_joint_3d',
                nodeClass: 'ConeTwistJoint3D',
                domain: '3d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#C084FC',
                description: 'Ball-and-socket 3D joint with cone swing and twist limits (shoulders, hips, ragdolls).',
                roleSummary: '3D Ball-and-socket ragdoll joint.',
              },
              {
                id: 'node_generic_6dof_joint_3d',
                nodeClass: 'Generic6DOFJoint3D',
                domain: '3d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#9333EA',
                description: '6-Degrees-Of-Freedom 3D physics joint with linear/angular motors and springs.',
                roleSummary: '3D 6-DOF motorized physics joint.',
              },
              {
                id: 'node_hinge_joint_3d',
                nodeClass: 'HingeJoint3D',
                domain: '3d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#A855F7',
                description: 'Single-axis 3D hinge joint for doors, wheels, drawbridges, and pendulums.',
                roleSummary: '3D Door/Wheel single-axis hinge joint.',
              },
              {
                id: 'node_pin_joint_3d',
                nodeClass: 'PinJoint3D',
                domain: '3d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#D8B4FE',
                description: 'Point-to-point 3D pivot joint for swinging chains, Wrecking balls, and ropes.',
                roleSummary: '3D Point pivot chain/pendulum joint.',
              },
              {
                id: 'node_slider_joint_3d',
                nodeClass: 'SliderJoint3D',
                domain: '3d',
                mappedObjectType: 'road_3d',
                previewColor: '#7E22CE',
                description: 'Linear piston 3D rail joint restricting movement along a single axis.',
                roleSummary: '3D Linear piston/rail slider joint.',
              },
            ],
          },
          {
            id: 'node_grid_map_3d',
            nodeClass: 'GridMap',
            domain: '3d',
            mappedObjectType: 'road_3d',
            previewColor: '#10B981',
            description: '3D tilemap grid for snapping modular 3D buildings, roads, walls, and voxel levels.',
            roleSummary: '3D Voxel/Modular tile grid map.',
          },
          {
            id: 'node_importer_mesh_instance_3d',
            nodeClass: 'ImporterMeshInstance3D',
            domain: '3d',
            mappedObjectType: 'house_3d',
            previewColor: '#EA580C',
            description: 'Imported GLB/GLTF/FBX 3D mesh container used during asset import pipelines.',
            roleSummary: '3D Imported GLB/FBX mesh instance.',
          },
          {
            id: 'node_lightmap_probe_3d',
            nodeClass: 'LightmapProbe',
            domain: '3d',
            mappedObjectType: 'sphere',
            previewColor: '#FDE047',
            description: 'Samples indirect baked lighting at a specific 3D point for dynamic characters.',
            roleSummary: '3D Indirect light sampling probe.',
          },
          {
            id: 'node_marker_3d',
            nodeClass: 'Marker3D',
            domain: '3d',
            mappedObjectType: 'sphere',
            previewColor: '#38BDF8',
            description: 'Lightweight 3D gizmo point for spawn points, muzzle flashes, and waypoints.',
            roleSummary: '3D Spawn point & waypoint marker.',
          },
          {
            id: 'node_navigation_link_3d',
            nodeClass: 'NavigationLink3D',
            domain: '3d',
            mappedObjectType: 'jump_pad_3d',
            previewColor: '#22D3EE',
            description: 'Connects two separated 3D navigation meshes across jumps, ladders, or teleporters.',
            roleSummary: '3D AI jump/teleporter nav link.',
          },
          {
            id: 'node_navigation_obstacle_3d',
            nodeClass: 'NavigationObstacle3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#F97316',
            description: 'Dynamic 3D avoidance obstacle that steers AI NavigationAgent3D units around it.',
            roleSummary: '3D Dynamic AI avoidance obstacle.',
          },
          {
            id: 'node_navigation_region_3d',
            nodeClass: 'NavigationRegion3D',
            domain: '3d',
            mappedObjectType: 'plane',
            previewColor: '#06B6D4',
            description: 'Walkable 3D navigation mesh surface for AI pathfinding and enemy patrols.',
            roleSummary: '3D Walkable AI NavMesh region.',
          },
          {
            id: 'node_openxr_composition_layer_3d',
            nodeClass: 'OpenXRCompositionLayer',
            domain: '3d',
            mappedObjectType: 'media_3d',
            previewColor: '#0EA5E9',
            description: 'High-clarity OpenXR compositor layer for crisp VR UI and video overlays.',
            roleSummary: '3D OpenXR high-DPI compositor layer.',
            children: [
              {
                id: 'node_openxr_composition_layer_cylinder_3d',
                nodeClass: 'OpenXRCompositionLayerCylinder',
                domain: '3d',
                mappedObjectType: 'media_3d',
                previewColor: '#38BDF8',
                description: 'Curved cylindrical OpenXR display layer wrapping around the VR user.',
                roleSummary: '3D Curved VR HUD cylinder layer.',
              },
              {
                id: 'node_openxr_composition_layer_equirect_3d',
                nodeClass: 'OpenXRCompositionLayerEquirect',
                domain: '3d',
                mappedObjectType: 'sphere',
                previewColor: '#0284C7',
                description: '360-degree equirectangular dome layer for VR skyboxes and 360 videos.',
                roleSummary: '3D 360° Equirectangular VR dome layer.',
              },
              {
                id: 'node_openxr_composition_layer_quad_3d',
                nodeClass: 'OpenXRCompositionLayerQuad',
                domain: '3d',
                mappedObjectType: 'media_3d',
                previewColor: '#22D3EE',
                description: 'Flat rectangular floating quad screen inside 3D OpenXR space.',
                roleSummary: '3D Flat VR floating screen quad.',
              },
            ],
          },
          {
            id: 'node_openxr_hand_3d',
            nodeClass: 'OpenXRHand',
            domain: '3d',
            mappedObjectType: 'character_3d',
            previewColor: '#06B6D4',
            description: 'Tracks articulated 3D left/right VR hand joints via OpenXR.',
            roleSummary: '3D OpenXR articulated hand node.',
          },
          {
            id: 'node_openxr_render_model_3d',
            nodeClass: 'OpenXRRenderModel',
            domain: '3d',
            mappedObjectType: 'box_3d',
            previewColor: '#38BDF8',
            description: 'Displays the exact 3D hardware mesh of the user’s connected VR controller.',
            roleSummary: '3D VR Controller hardware mesh.',
          },
          {
            id: 'node_openxr_render_model_manager_3d',
            nodeClass: 'OpenXRRenderModelManager',
            domain: '3d',
            mappedObjectType: 'logic_node',
            previewColor: '#0284C7',
            description: 'Automatically spawns and updates OpenXRRenderModel nodes for active VR controllers.',
            roleSummary: '3D VR Controller model manager.',
          },
          {
            id: 'node_path_3d',
            nodeClass: 'Path3D',
            domain: '3d',
            mappedObjectType: 'road_3d',
            previewColor: '#10B981',
            description: '3D Bezier curve spline for race tracks, camera rails, enemy patrol routes, and pipes.',
            roleSummary: '3D Bezier spline path / track.',
            children: [
              {
                id: 'node_path_follow_3d',
                nodeClass: 'PathFollow3D',
                domain: '3d',
                mappedObjectType: 'car_3d',
                previewColor: '#34D399',
                description: 'Moves and rotates child 3D objects smoothly along a parent Path3D curve.',
                roleSummary: '3D Spline follower carriage.',
              },
            ],
          },
          {
            id: 'node_path_follow_3d_direct',
            nodeClass: 'PathFollow3D',
            domain: '3d',
            mappedObjectType: 'car_3d',
            previewColor: '#34D399',
            description: 'Moves and rotates child 3D objects smoothly along a Path3D curve.',
            roleSummary: '3D Spline follower carriage.',
          },
          {
            id: 'node_ray_cast_3d',
            nodeClass: 'RayCast3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#EF4444',
            description: '3D laser raycast sensor for gun bullets, line-of-sight detection, and ground checks.',
            roleSummary: '3D Laser line-of-sight & bullet raycast.',
          },
          {
            id: 'node_remote_transform_3d',
            nodeClass: 'RemoteTransform3D',
            domain: '3d',
            mappedObjectType: 'sphere',
            previewColor: '#8B5CF6',
            description: 'Pushes its 3D position, rotation, and scale remotely to another Node3D in the scene.',
            roleSummary: '3D Remote transform synchronizer.',
          },
          {
            id: 'node_shape_cast_3d',
            nodeClass: 'ShapeCast3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#F97316',
            description: 'Sweeps a thick 3D Sphere/Box/Capsule volume forward to detect wide multi-hit collisions.',
            roleSummary: '3D Volumetric sweep shape-cast sensor.',
          },
          {
            id: 'node_skeleton_3d',
            nodeClass: 'Skeleton3D',
            domain: '3d',
            mappedObjectType: 'character_3d',
            previewColor: '#FB7185',
            description: 'Hierarchical 3D bone rig that drives skinned character meshes and IK modifiers.',
            roleSummary: '3D Character bone hierarchy rig.',
          },
          {
            id: 'node_spring_arm_3d',
            nodeClass: 'SpringArm3D',
            domain: '3d',
            mappedObjectType: 'camera_loop',
            previewColor: '#6366F1',
            description: 'Third-person 3D camera boom arm that automatically retracts to prevent clipping through walls.',
            roleSummary: '3D Anti-clip third-person camera boom arm.',
          },
          {
            id: 'node_spring_bone_collision_3d',
            nodeClass: 'SpringBoneCollision3D',
            domain: '3d',
            mappedObjectType: 'capsule_3d',
            previewColor: '#C084FC',
            description: 'Collider attached to a 3D skeleton that prevents spring-bone hair/cloth from clipping inside the body.',
            roleSummary: '3D Spring-bone cloth/hair collider base.',
            children: [
              {
                id: 'node_spring_bone_collision_capsule_3d',
                nodeClass: 'SpringBoneCollisionCapsule3D',
                domain: '3d',
                mappedObjectType: 'capsule_3d',
                previewColor: '#A855F7',
                description: 'Capsule-shaped 3D collider for limb/torso spring-bone cloth and hair simulation.',
                roleSummary: '3D Capsule spring-bone collider.',
              },
              {
                id: 'node_spring_bone_collision_plane_3d',
                nodeClass: 'SpringBoneCollisionPlane3D',
                domain: '3d',
                mappedObjectType: 'plane',
                previewColor: '#9333EA',
                description: 'Infinite plane 3D floor/wall collider for spring-bone chains and curtains.',
                roleSummary: '3D Plane spring-bone floor collider.',
              },
              {
                id: 'node_spring_bone_collision_sphere_3d',
                nodeClass: 'SpringBoneCollisionSphere3D',
                domain: '3d',
                mappedObjectType: 'sphere',
                previewColor: '#D8B4FE',
                description: 'Spherical 3D head/shoulder collider for spring-bone hair and necklace physics.',
                roleSummary: '3D Sphere spring-bone head collider.',
              },
            ],
          },
          {
            id: 'node_vehicle_wheel_3d',
            nodeClass: 'VehicleWheel3D',
            domain: '3d',
            mappedObjectType: 'bike_3d',
            previewColor: '#E11D48',
            description: '3D physics wheel with suspension travel, tire friction slip, steering, and traction.',
            roleSummary: '3D Suspension & traction vehicle wheel.',
          },
          {
            id: 'node_xr_node_3d',
            nodeClass: 'XRNode3D',
            aliases: ['XRNodes3D'],
            domain: '3d',
            mappedObjectType: 'box_3d',
            previewColor: '#06B6D4',
            description: 'Tracked 3D spatial node positioned by an XR pose tracker.',
            roleSummary: '3D Tracked XR spatial pose node.',
            children: [
              {
                id: 'node_xr_anchor_3d',
                nodeClass: 'XRAnchor3D',
                aliases: ['XRAchor3D'],
                domain: '3d',
                mappedObjectType: 'sphere',
                previewColor: '#22D3EE',
                description: 'AR spatial anchor pinned to a real-world table, floor, or wall surface.',
                roleSummary: '3D AR Real-world surface anchor.',
              },
              {
                id: 'node_xr_controller_3d',
                nodeClass: 'XRController3D',
                domain: '3d',
                mappedObjectType: 'box_3d',
                previewColor: '#38BDF8',
                description: 'Tracked 3D left/right VR motion controller with trigger, grip, and thumbstick events.',
                roleSummary: '3D VR Motion controller node.',
              },
            ],
          },
          {
            id: 'node_xr_face_modifier_3d',
            nodeClass: 'XRFaceModifier3D',
            domain: '3d',
            mappedObjectType: 'character_3d',
            previewColor: '#EC4899',
            description: 'Drives 3D character facial blendshapes (lips, eyes, brows) from XR face tracking.',
            roleSummary: '3D XR Facial expression blendshape driver.',
          },
          {
            id: 'node_xr_origin_3d',
            nodeClass: 'XROrigin3D',
            domain: '3d',
            mappedObjectType: 'environment_3d',
            previewColor: '#0EA5E9',
            description: 'Root 3D reference frame mapping the physical VR/AR play space into the 3D world.',
            roleSummary: '3D VR/AR Play-space origin root.',
          },
          {
            id: 'node_invisible_block_3d',
            nodeClass: 'InvisibleBlock3D',
            aliases: ['InvisibleWall3D', 'Barrier3D'],
            domain: '3d',
            mappedObjectType: 'invisible_block_3d',
            previewColor: '#22D3EE',
            description: 'Invisible 3D collision boundary wall/block (visible cyan wireframe in editor, invisible solid collider in Play Mode).',
            roleSummary: '3D Invisible collision boundary block.',
            defaultCollider: 'box',
            defaultGravity: false,
          },
          {
            id: 'node_cloud_3d',
            nodeClass: 'Cloud3D',
            aliases: ['SkyCloud3D', 'VolumetricCloud3D'],
            domain: '3d',
            mappedObjectType: 'cloud_3d',
            previewColor: '#E2E8F0',
            description: 'Volumetric 3D animated sky cloud with drifting soft puffs and custom animation support.',
            roleSummary: '3D Animated volumetric sky cloud.',
          },
          {
            id: 'node_fire_asteroid_3d',
            nodeClass: 'FireAsteroid3D',
            aliases: ['LavaAsteroid3D', 'Meteor3D'],
            domain: '3d',
            mappedObjectType: 'fire_asteroid_3d',
            previewColor: '#F97316',
            description: 'Burning molten lava / fire asteroid with flame corona and sky-to-ground impact blast / block-break physics.',
            roleSummary: '3D Burning lava / fire asteroid.',
            defaultCollider: 'sphere',
          },
        ],
      },

      // ============================================================================
      // 3. CANVASITEM -> NODE2D & CONTROL HIERARCHY (2D & UI SCENE NODES)
      // ============================================================================
      {
        id: 'node_canvas_item',
        nodeClass: 'CanvasItem',
        domain: '2d',
        mappedObjectType: 'sprite_2d',
        previewColor: '#60A5FA',
        description: 'Base class for everything drawn in 2D space (both Node2D game objects and Control UI widgets).',
        roleSummary: '2D & UI Canvas drawable base class.',
        defaultLayer: '2D',
        children: [
          // ------------------------------------------------------------------------
          // 3A. COMPLETE NODE2D HIERARCHY (STRICT 2D GAME OBJECTS)
          // ------------------------------------------------------------------------
          {
            id: 'node_2d_root',
            nodeClass: 'Node2D',
            domain: '2d',
            mappedObjectType: 'sprite_2d',
            previewColor: '#3B82F6',
            description: 'Base 2D game object with 2D X/Y position, rotation angle, scale, and Z-index.',
            roleSummary: '2D Transform root for sprites, 2D physics, tilemaps & 2D lights.',
            defaultLayer: '2D',
            children: [
              {
                id: 'node_collision_object_2d',
                nodeClass: 'CollisionObject2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#F59E0B',
                description: 'Base node for all 2D physics bodies and 2D trigger areas.',
                roleSummary: '2D Collision & Physics base node.',
                defaultCollider: 'box',
                children: [
                  {
                    id: 'node_physics_body_2d',
                    nodeClass: 'PhysicsBody2D',
                    domain: '2d',
                    mappedObjectType: 'box_2d',
                    previewColor: '#D97706',
                    description: 'Base class for solid 2D physics bodies in platformers and top-down games.',
                    roleSummary: '2D Solid physics body base.',
                    defaultCollider: 'box',
                    children: [
                      {
                        id: 'node_static_body_2d',
                        nodeClass: 'StaticBody2D',
                        domain: '2d',
                        mappedObjectType: 'road_2d',
                        previewColor: '#64748B',
                        description: 'Immovable 2D collider for ground platforms, walls, and obstacles.',
                        roleSummary: '2D Static floor/wall platform body.',
                        defaultCollider: 'box',
                        defaultGravity: false,
                        children: [
                          {
                            id: 'node_animatable_body_2d',
                            nodeClass: 'AnimatableBody2D',
                            aliases: ['AnimationBody2D'],
                            domain: '2d',
                            mappedObjectType: 'road_2d',
                            previewColor: '#38BDF8',
                            description: 'Moving 2D elevator/platform that carries 2D characters smoothly.',
                            roleSummary: '2D Moving platform collider.',
                            defaultCollider: 'box',
                          },
                        ],
                      },
                      {
                        id: 'node_character_body_2d',
                        nodeClass: 'CharacterBody2D',
                        domain: '2d',
                        mappedObjectType: 'character_2d',
                        previewColor: '#3B82F6',
                        description: '2D player or enemy character body with move-and-slide platformer physics.',
                        roleSummary: '2D Player / Platformer character body.',
                        defaultCollider: 'capsule',
                        defaultGravity: true,
                      },
                      {
                        id: 'node_rigid_body_2d',
                        nodeClass: 'RigidBody2D',
                        domain: '2d',
                        mappedObjectType: 'box_2d',
                        previewColor: '#F59E0B',
                        description: 'Dynamic 2D physics crate/ball simulated by 2D gravity, bounce, and torque.',
                        roleSummary: '2D Dynamic gravity & bounce physics body.',
                        defaultCollider: 'box',
                        defaultGravity: true,
                      },
                      {
                        id: 'node_physical_bone_2d',
                        nodeClass: 'PhysicalBone2D',
                        aliases: ['PhysicsBone2D'],
                        domain: '2d',
                        mappedObjectType: 'capsule_2d',
                        previewColor: '#FB923C',
                        description: '2D ragdoll bone physics body linked to a Skeleton2D bone.',
                        roleSummary: '2D Ragdoll bone collider.',
                        defaultCollider: 'capsule',
                        defaultGravity: true,
                      },
                    ],
                  },
                  {
                    id: 'node_area_2d',
                    nodeClass: 'Area2D',
                    domain: '2d',
                    mappedObjectType: 'jump_pad_2d',
                    previewColor: '#10B981',
                    description: '2D trigger zone for coins, checkpoints, damage hazards, and jump pads.',
                    roleSummary: '2D Trigger zone & coin/hazard detector.',
                    defaultCollider: 'box',
                  },
                ],
              },
              {
                id: 'node_animated_sprite_2d',
                nodeClass: 'AnimatedSprite2D',
                aliases: ['AnimationSprite2D'],
                domain: '2d',
                mappedObjectType: 'character_2d',
                previewColor: '#06B6D4',
                description: '2D sprite node that plays multi-frame flipbook animations (Idle, Run, Jump, Attack).',
                roleSummary: '2D Animated character/effect sprite.',
              },
              {
                id: 'node_sprite_2d',
                nodeClass: 'Sprite2D',
                domain: '2d',
                mappedObjectType: 'sprite_2d',
                previewColor: '#3B82F6',
                description: 'Displays a 2D image texture with offset, flip, region crop, and PNG Cutout support.',
                roleSummary: '2D Image texture sprite.',
              },
              {
                id: 'node_cloud_2d',
                nodeClass: 'Cloud2D',
                aliases: ['SkyCloud2D'],
                domain: '2d',
                mappedObjectType: 'cloud_2d',
                previewColor: '#E2E8F0',
                description: 'Smoothly drifting 2D volumetric sky cloud with multi-puff shading and custom animation support.',
                roleSummary: '2D Animated sky cloud.',
              },
              {
                id: 'node_audio_listener_2d',
                nodeClass: 'AudioListener2D',
                domain: '2d',
                mappedObjectType: 'audio_sfx',
                previewColor: '#10B981',
                description: '2D positional audio listener center for left/right screen panning.',
                roleSummary: '2D Stereo audio listener.',
              },
              {
                id: 'node_audio_stream_player_2d',
                nodeClass: 'AudioStreamPlayer2D',
                domain: '2d',
                mappedObjectType: 'audio_sfx',
                previewColor: '#34D399',
                description: '2D positional sound effect emitter that pans and fades with 2D distance.',
                roleSummary: '2D Positional sound effect player.',
              },
              {
                id: 'node_back_buffer_copy_2d',
                nodeClass: 'BackBufferCopy',
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#8B5CF6',
                description: 'Copies a region of the 2D screen buffer for refraction, water, and blur shaders.',
                roleSummary: '2D Screen back-buffer shader copy.',
              },
              {
                id: 'node_bone_2d',
                nodeClass: 'Bone2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#FB7185',
                description: 'Articulated 2D joint inside a Skeleton2D hierarchy for cutout & mesh deformation.',
                roleSummary: '2D Skeleton joint bone.',
              },
              {
                id: 'node_cpu_particles_2d',
                nodeClass: 'CPUParticles2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#F97316',
                description: '2D particle emitter for explosions, dust puffs, coin sparkles, and trails.',
                roleSummary: '2D CPU Particle emitter.',
              },
              {
                id: 'node_gpu_particles_2d',
                nodeClass: 'GPUParticles2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#F43F5E',
                description: 'High-density GPU-accelerated 2D particle system for fire, rain, and magic.',
                roleSummary: '2D GPU Particle emitter.',
              },
              {
                id: 'node_camera_2d',
                nodeClass: 'Camera2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#06B6D4',
                description: '2D scrolling viewport camera with smooth follow damping, zoom, and screen limits.',
                roleSummary: '2D Scrolling follow camera.',
              },
              {
                id: 'node_canvas_group_2d',
                nodeClass: 'CanvasGroup',
                aliases: ['CanvasGroup2D'],
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#6366F1',
                description: 'Merges overlapping child 2D sprites into a single composite draw pass with shared opacity.',
                roleSummary: '2D Composite sprite group.',
              },
              {
                id: 'node_canvas_modulate_2d',
                nodeClass: 'CanvasModulate',
                aliases: ['CanvasModulate2D'],
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#A855F7',
                description: 'Tints the entire 2D canvas layer with an ambient night/sunset color multiply.',
                roleSummary: '2D Global ambient color tint.',
              },
              {
                id: 'node_collision_polygon_2d',
                nodeClass: 'CollisionPolygon2D',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#F59E0B',
                description: 'Custom 2D multi-vertex polygon collider for slopes, hills, and irregular sprites.',
                roleSummary: '2D Custom polygon slope collider.',
                defaultCollider: 'box',
              },
              {
                id: 'node_collision_shape_2d',
                nodeClass: 'CollisionShape2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#FBBF24',
                description: '2D Rectangle, Circle, or Capsule collider shape for 2D physics bodies.',
                roleSummary: '2D Collider shape (Box/Circle/Capsule).',
                defaultCollider: 'circle2d',
              },
              {
                id: 'node_joint_2d',
                nodeClass: 'Joint2D',
                domain: '2d',
                mappedObjectType: 'chain_curtain',
                previewColor: '#A855F7',
                description: 'Base 2D mechanical joint connecting two PhysicsBody2D nodes.',
                roleSummary: '2D Physics constraint joint base.',
                children: [
                  {
                    id: 'node_damped_spring_joint_2d',
                    nodeClass: 'DampedSpringJoint2D',
                    domain: '2d',
                    mappedObjectType: 'jump_pad_2d',
                    previewColor: '#10B981',
                    description: '2D elastic spring and shock-absorber joint for 2D vehicle suspension and trampolines.',
                    roleSummary: '2D Elastic spring suspension joint.',
                  },
                  {
                    id: 'node_groove_joint_2d',
                    nodeClass: 'GrooveJoint2D',
                    domain: '2d',
                    mappedObjectType: 'road_2d',
                    previewColor: '#38BDF8',
                    description: '2D sliding rail groove constraint that locks a body along a linear track.',
                    roleSummary: '2D Linear sliding rail groove joint.',
                  },
                  {
                    id: 'node_pin_joint_2d',
                    nodeClass: 'PinJoint2D',
                    domain: '2d',
                    mappedObjectType: 'chain_curtain',
                    previewColor: '#C084FC',
                    description: '2D rotating axle pin for wheels, swinging ropes, chains, and ragdoll hinges.',
                    roleSummary: '2D Wheel axle & rope pivot joint.',
                  },
                ],
              },
              {
                id: 'node_light_2d',
                nodeClass: 'Light2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#FBBF24',
                description: 'Base 2D dynamic light node casting additive illumination and 2D shadows.',
                roleSummary: '2D Dynamic light base.',
                children: [
                  {
                    id: 'node_directional_light_2d',
                    nodeClass: 'DirectionalLight2D',
                    domain: '2d',
                    mappedObjectType: 'sphere_2d',
                    previewColor: '#FDE047',
                    description: 'Full-screen 2D sunlight/moonlight beam casting parallel 2D shadows.',
                    roleSummary: '2D Sun/Moon directional light.',
                  },
                  {
                    id: 'node_point_light_2d',
                    nodeClass: 'PointLight2D',
                    domain: '2d',
                    mappedObjectType: 'sphere_2d',
                    previewColor: '#F59E0B',
                    description: 'Radial 2D torch, lantern, or glowing orb light with 2D shadow occlusion.',
                    roleSummary: '2D Radial torch / point light.',
                  },
                ],
              },
              {
                id: 'node_light_occluder_2d',
                nodeClass: 'LightOccluder2D',
                domain: '2d',
                mappedObjectType: 'box_2d',
                previewColor: '#475569',
                description: '2D shadow-casting polygon barrier that blocks Light2D rays.',
                roleSummary: '2D Shadow-casting light blocker.',
              },
              {
                id: 'node_line_2d',
                nodeClass: 'Line2D',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#38BDF8',
                description: 'Multi-point 2D polyline with customizable width curve, gradient, and laser texture.',
                roleSummary: '2D Polyline, laser beam & trail.',
              },
              {
                id: 'node_marker_2d',
                nodeClass: 'Marker2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#22D3EE',
                description: '2D gizmo crosshair for projectile spawn points, checkpoints, and anchors.',
                roleSummary: '2D Spawn point & anchor marker.',
              },
              {
                id: 'node_mesh_instance_2d',
                nodeClass: 'MeshInstance2D',
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#60A5FA',
                description: 'Renders a custom 2D vertex mesh deformed by Skeleton2D bones.',
                roleSummary: '2D Deformable polygon mesh.',
              },
              {
                id: 'node_multi_mesh_instance_2d',
                nodeClass: 'MultiMeshInstance2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#22C55E',
                description: 'Batch-renders thousands of 2D bullets, stars, or grass blades in a single draw call.',
                roleSummary: '2D Instanced batch sprite renderer.',
              },
              {
                id: 'node_navigation_link_2d',
                nodeClass: 'NavigationLink2D',
                domain: '2d',
                mappedObjectType: 'jump_pad_2d',
                previewColor: '#06B6D4',
                description: 'Bridges two 2D navigation regions across gaps, portals, or jump pads.',
                roleSummary: '2D AI pathfinding jump/portal link.',
              },
              {
                id: 'node_navigation_obstacle_2d',
                nodeClass: 'NavigationObstacle2D',
                domain: '2d',
                mappedObjectType: 'box_2d',
                previewColor: '#F97316',
                description: 'Dynamic 2D obstacle that 2D AI agents steer around in real time.',
                roleSummary: '2D Dynamic AI avoidance obstacle.',
              },
              {
                id: 'node_navigation_region_2d',
                nodeClass: 'NavigationRegion2D',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#22D3EE',
                description: 'Defines walkable 2D polygon terrain for NavigationAgent2D pathfinding.',
                roleSummary: '2D Walkable AI NavPolygon region.',
              },
              {
                id: 'node_parallax_2d',
                nodeClass: 'Parallax2D',
                domain: '2d',
                mappedObjectType: 'background_2d',
                previewColor: '#6366F1',
                description: 'Modern 2D parallax scrolling container with scroll scale and infinite repeat.',
                roleSummary: '2D Multi-speed parallax scroller.',
              },
              {
                id: 'node_parallax_layer_2d',
                nodeClass: 'ParallaxLayer',
                domain: '2d',
                mappedObjectType: 'background_2d',
                previewColor: '#4F46E5',
                description: 'Depth-layered 2D background slice that scrolls relative to Camera2D movement.',
                roleSummary: '2D Depth-scrolling background layer.',
              },
              {
                id: 'node_path_2d',
                nodeClass: 'Path2D',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#10B981',
                description: '2D Bezier curve path for enemy patrol routes, tower-defense tracks, and platforms.',
                roleSummary: '2D Bezier spline track.',
                children: [
                  {
                    id: 'node_path_follow_2d',
                    nodeClass: 'PathFollow2D',
                    domain: '2d',
                    mappedObjectType: 'capsule_2d',
                    previewColor: '#34D399',
                    description: 'Moves child 2D nodes smoothly along a parent Path2D spline.',
                    roleSummary: '2D Spline follower carriage.',
                  },
                ],
              },
              {
                id: 'node_path_follow_2d_direct',
                nodeClass: 'PathFollow2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#34D399',
                description: 'Moves child 2D nodes smoothly along a Path2D spline.',
                roleSummary: '2D Spline follower carriage.',
              },
              {
                id: 'node_polygon_2d',
                nodeClass: 'Polygon2D',
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#EC4899',
                description: 'Filled 2D vector polygon shape with UV texture mapping and vertex colors.',
                roleSummary: '2D Filled vector polygon shape.',
              },
              {
                id: 'node_ray_cast_2d',
                nodeClass: 'RayCast2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#EF4444',
                description: '2D directional ray sensor for ledges, walls, lasers, and enemy sightlines.',
                roleSummary: '2D Line-of-sight & ledge ray sensor.',
              },
              {
                id: 'node_remote_transform_2d',
                nodeClass: 'RemoteTransform2D',
                domain: '2d',
                mappedObjectType: 'sphere_2d',
                previewColor: '#8B5CF6',
                description: 'Synchronizes its 2D transform remotely onto another Node2D target.',
                roleSummary: '2D Remote transform synchronizer.',
              },
              {
                id: 'node_shape_cast_2d',
                nodeClass: 'ShapeCast2D',
                domain: '2d',
                mappedObjectType: 'capsule_2d',
                previewColor: '#F97316',
                description: 'Sweeps a thick 2D Circle/Rectangle shape along a vector to detect wide 2D hits.',
                roleSummary: '2D Volumetric sweep shape-cast sensor.',
              },
              {
                id: 'node_skeleton_2d',
                nodeClass: 'Skeleton2D',
                domain: '2d',
                mappedObjectType: 'character_2d',
                previewColor: '#FB7185',
                description: 'Root 2D bone rig hierarchy for Bone2D cutout and mesh-deformed 2D characters.',
                roleSummary: '2D Character bone rig root.',
              },
              {
                id: 'node_tile_map_2d',
                nodeClass: 'TileMap',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#10B981',
                description: '2D grid-based level map supporting terrain tiles, auto-tiling, and tile collisions.',
                roleSummary: '2D Grid TileMap level builder.',
                children: [
                  {
                    id: 'node_tile_map_layer_2d',
                    nodeClass: 'TileMapLayer',
                    domain: '2d',
                    mappedObjectType: 'road_2d',
                    previewColor: '#34D399',
                    description: 'Individual 2D tile grid layer for foreground, ground, or decoration tiles.',
                    roleSummary: '2D Single TileMap layer.',
                  },
                ],
              },
              {
                id: 'node_tile_map_layer_2d_direct',
                nodeClass: 'TileMapLayer',
                domain: '2d',
                mappedObjectType: 'road_2d',
                previewColor: '#34D399',
                description: 'Individual 2D tile grid layer for foreground, ground, or decoration tiles.',
                roleSummary: '2D Single TileMap layer.',
              },
              {
                id: 'node_touch_screen_button_2d',
                nodeClass: 'TouchScreenButton',
                domain: 'ui_control',
                mappedObjectType: 'button_custom',
                previewColor: '#EC4899',
                description: 'Mobile multi-touch action button for 2D & 3D HUD overlays.',
                roleSummary: 'Mobile Touch HUD action button.',
              },
              {
                id: 'node_visible_on_screen_notifier_2d',
                nodeClass: 'VisibleOnScreenNotifier2D',
                aliases: ['VisualOnScreenNotifier', 'VisualOnScreenNotifier2D'],
                domain: '2d',
                mappedObjectType: 'cube_2d',
                previewColor: '#F472B6',
                description: 'Emits signals when a 2D object enters or leaves the visible 2D camera screen.',
                roleSummary: '2D Screen visibility detector.',
                children: [
                  {
                    id: 'node_visible_on_screen_enabler_2d',
                    nodeClass: 'VisibleOnScreenEnabler2D',
                    aliases: ['VisualOnScreenEnabler2D'],
                    domain: '2d',
                    mappedObjectType: 'cube_2d',
                    previewColor: '#EC4899',
                    description: 'Automatically pauses off-screen 2D enemies and particles to save battery & FPS.',
                    roleSummary: '2D Off-screen auto-pause optimizer.',
                  },
                ],
              },
            ],
          },

          // ------------------------------------------------------------------------
          // 3B. COMPLETE CONTROL, CONTAINER, BUTTONS, RANGE/SLIDER/SCROLLBAR & INSPECTOR
          // ------------------------------------------------------------------------
          {
            id: 'node_control_root',
            nodeClass: 'Control',
            domain: 'ui_control',
            mappedObjectType: 'hud_element',
            previewColor: '#22C55E',
            description: 'Base class for all interactive UI controls, HUD widgets, containers, buttons, and sliders.',
            roleSummary: 'Interactive UI & HUD Control root (works on 2D, 3D & App screens).',
            defaultLayer: 'UI',
            children: [
              // Containers
              {
                id: 'node_container',
                nodeClass: 'Container',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#10B981',
                description: 'Base responsive layout container that automatically arranges child Control widgets.',
                roleSummary: 'Responsive UI layout container base.',
                children: [
                  {
                    id: 'node_aspect_ratio_container',
                    nodeClass: 'AspectRatioContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#14B8A6',
                    description: 'Preserves a fixed width-to-height aspect ratio (e.g., 16:9 or 1:1) for child UI.',
                    roleSummary: 'Fixed Aspect-Ratio UI container.',
                  },
                  {
                    id: 'node_box_container',
                    nodeClass: 'BoxContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#10B981',
                    description: 'Stacks child UI controls in a linear horizontal or vertical flex box.',
                    roleSummary: 'Linear flex BoxContainer.',
                    children: [
                      {
                        id: 'node_hbox_container',
                        nodeClass: 'HBoxContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#22C55E',
                        description: 'Arranges child buttons and UI widgets horizontally side-by-side.',
                        roleSummary: 'Horizontal row UI container (HBox).',
                      },
                      {
                        id: 'node_vbox_container',
                        nodeClass: 'VBoxContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#16A34A',
                        description: 'Arranges child buttons, forms, and UI widgets vertically top-to-bottom.',
                        roleSummary: 'Vertical column UI container (VBox).',
                        children: [
                          {
                            id: 'node_color_picker',
                            nodeClass: 'ColorPicker',
                            domain: 'ui_control',
                            mappedObjectType: 'hud_element',
                            previewColor: '#EC4899',
                            description: 'Interactive RGB/HSV color wheel, hex input, and swatch palette widget.',
                            roleSummary: 'Interactive Color Picker UI widget.',
                          },
                        ],
                      },
                    ],
                  },
                  {
                    id: 'node_center_container',
                    nodeClass: 'CenterContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#059669',
                    description: 'Keeps child UI widgets centered horizontally and vertically inside its bounds.',
                    roleSummary: 'Auto-centering UI container.',
                  },
                  {
                    id: 'node_flow_container',
                    nodeClass: 'FlowContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#0D9488',
                    description: 'Wraps child UI elements onto new lines/columns when space runs out.',
                    roleSummary: 'Wrapping flex-flow UI container.',
                    children: [
                      {
                        id: 'node_hflow_container',
                        nodeClass: 'HFlowContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#14B8A6',
                        description: 'Flows child tags/buttons left-to-right and wraps onto the next row.',
                        roleSummary: 'Horizontal wrapping row container (HFlow).',
                      },
                      {
                        id: 'node_vflow_container',
                        nodeClass: 'VFlowContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#2DD4BF',
                        description: 'Flows child widgets top-to-bottom and wraps onto the next column.',
                        roleSummary: 'Vertical wrapping column container (VFlow).',
                      },
                    ],
                  },
                  {
                    id: 'node_foldable_container',
                    nodeClass: 'FoldableContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#10B981',
                    description: 'Collapsible accordion drawer that expands or folds child UI panels.',
                    roleSummary: 'Collapsible accordion UI container.',
                  },
                  {
                    id: 'node_graph_element',
                    nodeClass: 'GraphElement',
                    domain: 'ui_control',
                    mappedObjectType: 'logic_node',
                    previewColor: '#6366F1',
                    description: 'Base draggable element inside a visual GraphEdit node canvas.',
                    roleSummary: 'Visual Graph draggable element.',
                    children: [
                      {
                        id: 'node_graph_frame',
                        nodeClass: 'GraphFrame',
                        domain: 'ui_control',
                        mappedObjectType: 'logic_node',
                        previewColor: '#8B5CF6',
                        description: 'Resizable group comment frame that surrounds related GraphNodes.',
                        roleSummary: 'Visual Graph group frame.',
                      },
                      {
                        id: 'node_graph_node',
                        nodeClass: 'GraphNode',
                        domain: 'ui_control',
                        mappedObjectType: 'logic_node',
                        previewColor: '#4F46E5',
                        description: 'Connectable visual logic node box with input and output ports.',
                        roleSummary: 'Connectable visual script GraphNode.',
                      },
                    ],
                  },
                  {
                    id: 'node_graph_container',
                    nodeClass: 'GraphContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#6366F1',
                    description: 'Container panel for hosting visual node graphs and analytics charts.',
                    roleSummary: 'Graph & chart layout container.',
                  },
                  {
                    id: 'node_grid_container',
                    nodeClass: 'GridContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#10B981',
                    description: 'Arranges inventory slots, icons, and buttons into a multi-column grid.',
                    roleSummary: 'Multi-column inventory/grid UI container.',
                  },
                  {
                    id: 'node_margin_container',
                    nodeClass: 'MarginContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#34D399',
                    description: 'Adds configurable top, bottom, left, and right padding around child UI.',
                    roleSummary: 'Padded margin UI container.',
                  },
                  {
                    id: 'node_panel_container',
                    nodeClass: 'PanelContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#059669',
                    description: 'Fits child UI inside a styled dark/glass card background panel.',
                    roleSummary: 'Styled card PanelContainer.',
                  },
                  {
                    id: 'node_scroll_container',
                    nodeClass: 'ScrollContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'app_scrolling_page',
                    previewColor: '#0EA5E9',
                    description: 'Scrollable viewport box with touch drag and automatic H/V scrollbars.',
                    roleSummary: 'Touch-scrollable UI feed container.',
                  },
                  {
                    id: 'node_split_container',
                    nodeClass: 'SplitContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#14B8A6',
                    description: 'Divides two child UI panels with a draggable splitter bar.',
                    roleSummary: 'Draggable two-pane SplitContainer.',
                    children: [
                      {
                        id: 'node_hsplit_container',
                        nodeClass: 'HSplitContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#2DD4BF',
                        description: 'Left/Right horizontal split container with draggable divider.',
                        roleSummary: 'Left/Right horizontal SplitContainer.',
                      },
                      {
                        id: 'node_vsplit_container',
                        nodeClass: 'VSplitContainer',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#0D9488',
                        description: 'Top/Bottom vertical split container with draggable divider.',
                        roleSummary: 'Top/Bottom vertical SplitContainer.',
                      },
                    ],
                  },
                  {
                    id: 'node_sub_viewport_container',
                    nodeClass: 'SubViewportContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#06B6D4',
                    description: 'Displays a live SubViewport (3D preview or minimap) inside a 2D UI Control.',
                    roleSummary: 'Minimap / 3D-in-UI SubViewport display.',
                  },
                  {
                    id: 'node_tab_container',
                    nodeClass: 'TabContainer',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#3B82F6',
                    description: 'Multi-page tabbed UI container with clickable header tabs.',
                    roleSummary: 'Tabbed multi-page UI container.',
                  },
                ],
              },

              // BaseButton & All Button Subclasses
              {
                id: 'node_base_button',
                nodeClass: 'BaseButton',
                domain: 'ui_control',
                mappedObjectType: 'button_custom',
                previewColor: '#3B82F6',
                description: 'Base class for all interactive clickable/touchable UI and HUD buttons.',
                roleSummary: 'Interactive button base class.',
                children: [
                  {
                    id: 'node_button',
                    nodeClass: 'Button',
                    domain: 'ui_control',
                    mappedObjectType: 'button_custom',
                    previewColor: '#2563EB',
                    description: 'Standard styled button supporting text label, icon, and click/hold FireScript.',
                    roleSummary: 'Clickable UI / HUD Button.',
                    children: [
                      {
                        id: 'node_check_button',
                        nodeClass: 'CheckButton',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#10B981',
                        description: 'On/Off sliding toggle switch button for game settings and power toggles.',
                        roleSummary: 'On/Off sliding switch CheckButton.',
                      },
                      {
                        id: 'node_check_box',
                        nodeClass: 'CheckBox',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#22C55E',
                        description: 'Tickable checkbox button (✓) for boolean options and multi-select lists.',
                        roleSummary: 'Tickable CheckBox (✓) control.',
                      },
                      {
                        id: 'node_color_picker_button',
                        nodeClass: 'ColorPickerButton',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#EC4899',
                        description: 'Swatch button that opens a popup color picker when clicked.',
                        roleSummary: 'Popup ColorPicker swatch button.',
                      },
                      {
                        id: 'node_menu_button',
                        nodeClass: 'MenuButton',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#8B5CF6',
                        description: 'Button that opens a dropdown PopupMenu list of actions when clicked.',
                        roleSummary: 'Dropdown MenuButton.',
                      },
                      {
                        id: 'node_option_button',
                        nodeClass: 'OptionButton',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#6366F1',
                        description: 'Dropdown selector button displaying the currently chosen item.',
                        roleSummary: 'Dropdown select OptionButton.',
                      },
                    ],
                  },
                  {
                    id: 'node_link_button',
                    nodeClass: 'LinkButton',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#38BDF8',
                    description: 'Underlined hyperlink-style text button for navigation and external links.',
                    roleSummary: 'Hyperlink-style text button.',
                  },
                  {
                    id: 'node_texture_button',
                    nodeClass: 'TextureButton',
                    domain: 'ui_control',
                    mappedObjectType: 'button_custom',
                    previewColor: '#F43F5E',
                    description: 'Custom skin/PNG image button with normal, pressed, and hover textures.',
                    roleSummary: 'Custom image/PNG TextureButton.',
                  },
                ],
              },

              // TextEdit & CodeEdit
              {
                id: 'node_text_edit',
                nodeClass: 'TextEdit',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#64748B',
                description: 'Multi-line editable text area for notes, chat logs, and descriptions.',
                roleSummary: 'Multi-line editable text box.',
                children: [
                  {
                    id: 'node_code_edit',
                    nodeClass: 'CodeEdit',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#3B82F6',
                    description: 'Code editor control with line numbers, syntax highlighting, and code folding.',
                    roleSummary: 'In-app CodeEdit script editor box.',
                  },
                ],
              },

              // Range -> ScrollBar (HScrollBar, VScrollBar), Slider (HSlider, VSlider), ProgressBar, SpinBox, TextureProgressBar
              {
                id: 'node_range',
                nodeClass: 'Range',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#F59E0B',
                description: 'Base class for numeric min/max/value controls (Sliders, ScrollBars, ProgressBars).',
                roleSummary: 'Numeric range control base (min/max/value).',
                children: [
                  {
                    id: 'node_scroll_bar',
                    nodeClass: 'ScrollBar',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#0EA5E9',
                    description: 'Draggable scrollbar track for scrolling content horizontally or vertically.',
                    roleSummary: 'Draggable ScrollBar track base.',
                    children: [
                      {
                        id: 'node_h_scroll_bar',
                        nodeClass: 'HScrollBar',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#38BDF8',
                        description: 'Horizontal scrollbar (left/right drag thumb) for wide content.',
                        roleSummary: 'Horizontal ScrollBar (HScrollBar).',
                      },
                      {
                        id: 'node_v_scroll_bar',
                        nodeClass: 'VScrollBar',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#0284C7',
                        description: 'Vertical scrollbar (up/down drag thumb) for tall lists and pages.',
                        roleSummary: 'Vertical ScrollBar (VScrollBar).',
                      },
                    ],
                  },
                  {
                    id: 'node_slider',
                    nodeClass: 'Slider',
                    aliases: ['SlideBar'],
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#F59E0B',
                    description: 'Interactive draggable thumb slider for volume, sensitivity, speed, and zoom.',
                    roleSummary: 'Interactive draggable Slider base.',
                    children: [
                      {
                        id: 'node_h_slider',
                        nodeClass: 'HSlider',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#FBBF24',
                        description: 'Horizontal slider bar for adjusting values smoothly left-to-right.',
                        roleSummary: 'Horizontal Slider (HSlider).',
                      },
                      {
                        id: 'node_v_slider',
                        nodeClass: 'VSlider',
                        domain: 'ui_control',
                        mappedObjectType: 'hud_element',
                        previewColor: '#D97706',
                        description: 'Vertical slider bar for throttle, elevation, or mixer levels.',
                        roleSummary: 'Vertical Slider (VSlider).',
                      },
                    ],
                  },
                  {
                    id: 'node_progress_bar',
                    nodeClass: 'ProgressBar',
                    aliases: ['ProgressBat'],
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#10B981',
                    description: 'HP bar, XP bar, or loading progress indicator showing 0% to 100% fill.',
                    roleSummary: 'HP / XP / Loading ProgressBar.',
                  },
                  {
                    id: 'node_spin_box',
                    nodeClass: 'SpinBox',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#8B5CF6',
                    description: 'Numeric input field with Up/Down increment stepper arrows.',
                    roleSummary: 'Numeric stepper SpinBox.',
                  },
                  {
                    id: 'node_texture_progress_bar',
                    nodeClass: 'TextureProgressBar',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#EC4899',
                    description: 'Custom image/radial health & cooldown bar using under/over/progress textures.',
                    roleSummary: 'Custom textured/radial HP & Cooldown bar.',
                  },
                ],
              },

              // Separator -> HSeparator, VSeparator
              {
                id: 'node_separator',
                nodeClass: 'Separator',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#475569',
                description: 'Visual divider line separating groups of UI buttons or menu items.',
                roleSummary: 'UI Divider line separator.',
                children: [
                  {
                    id: 'node_h_separator',
                    nodeClass: 'HSeparator',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#64748B',
                    description: 'Horizontal divider rule between stacked vertical UI sections.',
                    roleSummary: 'Horizontal divider line (HSeparator).',
                  },
                  {
                    id: 'node_v_separator',
                    nodeClass: 'VSeparator',
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#64748B',
                    description: 'Vertical divider rule between side-by-side toolbar items.',
                    roleSummary: 'Vertical divider line (VSeparator).',
                  },
                ],
              },

              // Inspector -> HInspector (Horizontal Inspector), VInspector (Vertical Inspector)
              {
                id: 'node_inspector',
                nodeClass: 'Inspector',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#06B6D4',
                description: 'Live property inspector panel widget for viewing and tweaking object variables.',
                roleSummary: 'Live property Inspector widget.',
                children: [
                  {
                    id: 'node_h_inspector',
                    nodeClass: 'HInspector',
                    aliases: ['HorizontalInspector'],
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#22D3EE',
                    description: 'Horizontal Inspector bar displaying live object properties side-by-side.',
                    roleSummary: 'Horizontal property Inspector bar (HInspector).',
                  },
                  {
                    id: 'node_v_inspector',
                    nodeClass: 'VInspector',
                    aliases: ['VerticalInspector'],
                    domain: 'ui_control',
                    mappedObjectType: 'hud_element',
                    previewColor: '#0891B2',
                    description: 'Vertical Inspector dock displaying stacked object properties top-to-bottom.',
                    roleSummary: 'Vertical property Inspector dock (VInspector).',
                  },
                ],
              },

              // Direct Control UI Widgets
              {
                id: 'node_color_rect',
                nodeClass: 'ColorRect',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#3B82F6',
                description: 'Solid colored UI rectangle for backgrounds, banners, and screen fades.',
                roleSummary: 'Solid color UI rectangle.',
              },
              {
                id: 'node_graph_edit',
                nodeClass: 'GraphEdit',
                domain: 'ui_control',
                mappedObjectType: 'logic_node',
                previewColor: '#6366F1',
                description: 'Interactive panning/zooming visual node graph workspace for connecting GraphNodes.',
                roleSummary: 'Visual node graph editor canvas.',
              },
              {
                id: 'node_item_list',
                nodeClass: 'ItemList',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#10B981',
                description: 'Selectable list or icon grid of inventory items, servers, or songs.',
                roleSummary: 'Selectable list / inventory grid.',
              },
              {
                id: 'node_label',
                nodeClass: 'Label',
                domain: 'ui_control',
                mappedObjectType: 'app_text',
                previewColor: '#38BDF8',
                description: 'Displays crisp plain text for scores, player names, timers, and headings.',
                roleSummary: 'UI Text Label widget.',
              },
              {
                id: 'node_line_edit',
                nodeClass: 'LineEdit',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#0EA5E9',
                description: 'Single-line text input box for usernames, search bars, passwords, and chat.',
                roleSummary: 'Single-line text input field.',
              },
              {
                id: 'node_menu_bar',
                nodeClass: 'MenuBar',
                domain: 'ui_control',
                mappedObjectType: 'app_navbar',
                previewColor: '#4F46E5',
                description: 'Top application menu bar hosting File, Edit, View, and custom dropdown menus.',
                roleSummary: 'Top application MenuBar.',
              },
              {
                id: 'node_nine_patch_rect',
                nodeClass: 'NinePatchRect',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#A855F7',
                description: '9-slice scalable UI frame texture that stretches without distorting corners.',
                roleSummary: '9-Slice scalable UI border frame.',
              },
              {
                id: 'node_panel',
                nodeClass: 'Panel',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#334155',
                description: 'Styled dark UI surface card for HUD boxes, dialogs, and inventory backdrops.',
                roleSummary: 'Styled UI background Panel.',
              },
              {
                id: 'node_reference_rect',
                nodeClass: 'ReferenceRect',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#F43F5E',
                description: 'Wireframe layout guide rectangle visible in the editor for aligning HUD controls.',
                roleSummary: 'Wireframe HUD alignment guide.',
              },
              {
                id: 'node_rich_text_label',
                nodeClass: 'RichTextLabel',
                domain: 'ui_control',
                mappedObjectType: 'app_text',
                previewColor: '#EC4899',
                description: 'Formatted text display supporting bold, colors, badges, waves, and scrolling.',
                roleSummary: 'Rich formatted multi-color text label.',
              },
              {
                id: 'node_tab_bar',
                nodeClass: 'TabBar',
                domain: 'ui_control',
                mappedObjectType: 'app_navbar',
                previewColor: '#2563EB',
                description: 'Horizontal strip of switchable navigation tabs.',
                roleSummary: 'Switchable navigation TabBar.',
              },
              {
                id: 'node_texture_rect',
                nodeClass: 'TextureRect',
                domain: 'ui_control',
                mappedObjectType: 'app_image',
                previewColor: '#14B8A6',
                description: 'Displays an icon, avatar, or banner image inside a UI Control layout.',
                roleSummary: 'UI Image / Icon TextureRect.',
              },
              {
                id: 'node_tree',
                nodeClass: 'Tree',
                domain: 'ui_control',
                mappedObjectType: 'hud_element',
                previewColor: '#22C55E',
                description: 'Expandable hierarchical tree view widget for folders, files, and skill trees.',
                roleSummary: 'Expandable hierarchy Tree widget.',
              },
              {
                id: 'node_video_stream_player',
                nodeClass: 'VideoStreamPlayer',
                domain: 'ui_control',
                mappedObjectType: 'app_video_player',
                previewColor: '#EF4444',
                description: 'In-game and in-app video stream player supporting MP4/WebM cutscenes and streams.',
                roleSummary: 'HD VideoStreamPlayer widget.',
              },
              {
                id: 'node_virtual_joystick',
                nodeClass: 'VirtualJoystick',
                domain: 'ui_control',
                mappedObjectType: 'joystick',
                previewColor: '#3B82F6',
                description: '360-degree analog touch joystick driving 2D and 3D character movement.',
                roleSummary: 'Analog touch VirtualJoystick (2D & 3D).',
              },
            ],
          },
        ],
      },

      // ============================================================================
      // 4. CANVAS, CANVASLAYER, ANIMATION, AUDIO, NETWORK, NAVIGATION & UTILITY NODES
      // ============================================================================
      {
        id: 'node_canvas_layer',
        nodeClass: 'CanvasLayer',
        aliases: ['Canvas'],
        domain: 'canvas_utility',
        mappedObjectType: 'hud_element',
        previewColor: '#8B5CF6',
        description: 'Independent 2D rendering layer that stays fixed on screen for HUDs or background parallax.',
        roleSummary: 'Screen-pinned HUD & Parallax CanvasLayer.',
        children: [
          {
            id: 'node_parallax_background',
            nodeClass: 'ParallaxBackground',
            domain: '2d',
            mappedObjectType: 'background_2d',
            previewColor: '#6366F1',
            description: 'Multi-layer scrolling 2D background canvas synchronized with Camera2D.',
            roleSummary: '2D Multi-layer ParallaxBackground.',
          },
        ],
      },
      {
        id: 'node_animation_mixer',
        nodeClass: 'AnimationMixer',
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#A855F7',
        description: 'Base animation blending engine that mixes tracks for 2D and 3D objects.',
        roleSummary: 'Animation track blending mixer.',
        children: [
          {
            id: 'node_animation_player',
            nodeClass: 'AnimationPlayer',
            domain: 'canvas_utility',
            mappedObjectType: 'logic_node',
            previewColor: '#C084FC',
            description: 'Plays keyframe animation clips (Idle, Walk, Sprint, Jump, Cutscenes) on any 2D/3D property.',
            roleSummary: 'Keyframe AnimationPlayer (2D/3D/UI).',
          },
          {
            id: 'node_animation_tree',
            nodeClass: 'AnimationTree',
            domain: 'canvas_utility',
            mappedObjectType: 'logic_node',
            previewColor: '#9333EA',
            description: 'State-machine and blend-space graph for smooth 2D/3D character locomotion transitions.',
            roleSummary: 'State-machine & blend-space AnimationTree.',
          },
        ],
      },
      {
        id: 'node_animation_player_standalone',
        nodeClass: 'AnimationPlayer',
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#C084FC',
        description: 'Standalone top-level keyframe AnimationPlayer for 2D, 3D, and UI properties.',
        roleSummary: 'Top-level keyframe AnimationPlayer.',
      },
      {
        id: 'node_audio_stream_player',
        nodeClass: 'AudioStreamPlayer',
        domain: 'canvas_utility',
        mappedObjectType: 'audio_sfx',
        previewColor: '#10B981',
        description: 'Non-positional stereo audio player for background music, UI clicks, and voiceovers.',
        roleSummary: 'Global music & SFX AudioStreamPlayer.',
      },
      {
        id: 'node_http_request',
        nodeClass: 'HTTPRequest',
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#0EA5E9',
        description: 'Sends asynchronous REST/JSON HTTP requests to backend APIs and cloud endpoints.',
        roleSummary: 'Async REST/JSON API HTTPRequest node.',
      },
      {
        id: 'node_multiplayer_spawner',
        nodeClass: 'MultiplayerSpawner',
        aliases: ['Spawner'],
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#F59E0B',
        description: 'Automatically replicates spawned players, bullets, and pickups across multiplayer peers.',
        roleSummary: 'Networked object MultiplayerSpawner.',
      },
      {
        id: 'node_multiplayer_synchronizer',
        nodeClass: 'MultiplayerSynchronizer',
        aliases: ['MultiSynchronizer', 'Synchronizer'],
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#EC4899',
        description: 'Continuously synchronizes position, rotation, health, and variables across multiplayer clients.',
        roleSummary: 'Real-time state MultiplayerSynchronizer.',
      },
      {
        id: 'node_navigation_agent_2d',
        nodeClass: 'NavigationAgent2D',
        domain: '2d',
        mappedObjectType: 'logic_node',
        previewColor: '#38BDF8',
        description: '2D AI pathfinding agent that computes obstacle-free paths across NavigationRegion2D.',
        roleSummary: '2D AI pathfinding NavigationAgent2D.',
      },
      {
        id: 'node_navigation_agent_3d',
        nodeClass: 'NavigationAgent3D',
        domain: '3d',
        mappedObjectType: 'logic_node',
        previewColor: '#F43F5E',
        description: '3D AI pathfinding agent that steers 3D enemies and NPCs across NavigationRegion3D.',
        roleSummary: '3D AI pathfinding NavigationAgent3D.',
      },
      {
        id: 'node_resource_preloader',
        nodeClass: 'ResourcePreloader',
        aliases: ['ResourcesPlayer'],
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#14B8A6',
        description: 'Preloads textures, audio clips, and 3D models into memory for zero-lag scene transitions.',
        roleSummary: 'Zero-lag asset ResourcePreloader.',
      },
      {
        id: 'node_shader_globals_overlay',
        nodeClass: 'ShaderGlobalsOverlay',
        aliases: ['ShaderGlobeOverlay'],
        domain: 'canvas_utility',
        mappedObjectType: 'hud_element',
        previewColor: '#8B5CF6',
        description: 'Monitors and controls global shader uniform variables (wind, time, atmosphere, bloom).',
        roleSummary: 'Global shader uniform overlay controller.',
      },
      {
        id: 'node_status_indicator',
        nodeClass: 'StatusIndicator',
        domain: 'canvas_utility',
        mappedObjectType: 'fps_counter',
        previewColor: '#22C55E',
        description: 'Displays live application status, FPS telemetry, and notification tray indicators.',
        roleSummary: 'Live FPS & app StatusIndicator.',
      },
      {
        id: 'node_timer',
        nodeClass: 'Timer',
        domain: 'canvas_utility',
        mappedObjectType: 'logic_node',
        previewColor: '#FBBF24',
        description: 'Countdown timer that triggers FireScript timeout events once or repeatedly at set intervals.',
        roleSummary: 'Countdown & interval Timer node.',
      },
      {
        id: 'node_world_environment',
        nodeClass: 'WorldEnvironment',
        domain: 'canvas_utility',
        mappedObjectType: 'environment_3d',
        previewColor: '#3B82F6',
        description: 'Controls global 2D/3D sky, ambient lighting, fog, tonemapping, glow, and weather atmosphere.',
        roleSummary: 'Global Sky, Fog & Lighting WorldEnvironment.',
      },
    ],
  },
];

function flattenTreeRecursive(
  nodes: EngineNodeDefinition[],
  parentClass: string,
  pathPrefix: string[],
  depth: number,
  out: FlattenedEngineNode[],
  seenIds: Set<string>
): void {
  for (const node of nodes) {
    const currentPath = [...pathPrefix, node.nodeClass];
    if (!seenIds.has(node.id)) {
      seenIds.add(node.id);
      out.push({
        ...node,
        parentClass,
        categoryPath: currentPath,
        depth,
      });
    }
    if (node.children && node.children.length > 0) {
      flattenTreeRecursive(node.children, node.nodeClass, currentPath, depth + 1, out, seenIds);
    }
  }
}

export const FLAT_ENGINE_NODES: FlattenedEngineNode[] = (() => {
  const out: FlattenedEngineNode[] = [];
  const seen = new Set<string>();
  flattenTreeRecursive(ENGINE_NODE_TREE, 'SceneTree', [], 0, out, seen);
  return out;
})();

export function getEngineNodeDomainBadge(domain: EngineNodeDomain): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (domain) {
    case '3d':
      return {
        label: '3D Spatial (Node3D)',
        shortLabel: '3D',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      };
    case '2d':
      return {
        label: '2D Canvas (Node2D)',
        shortLabel: '2D',
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      };
    case 'ui_control':
      return {
        label: 'UI / Control (HUD & App)',
        shortLabel: 'UI / Control',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      };
    case 'viewport_window':
      return {
        label: 'Viewport & Window',
        shortLabel: 'Viewport',
        badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      };
    case 'canvas_utility':
    default:
      return {
        label: 'Core / Utility Node',
        shortLabel: 'Utility',
        badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      };
  }
}

export function buildFireScriptForEngineNode(node: FlattenedEngineNode, instanceName: string): string {
  const cls = node.nodeClass;
  if (cls === 'VirtualJoystick') {
    return `on joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`;
  }
  if (
    cls === 'Button' ||
    cls === 'BaseButton' ||
    cls === 'TextureButton' ||
    cls === 'LinkButton' ||
    cls === 'TouchScreenButton'
  ) {
    return `on button press "${instanceName}":\n  Show on screen = "${instanceName} (${cls}) Pressed"\n;`;
  }
  if (cls === 'CheckButton' || cls === 'CheckBox') {
    return `on click:\n  Show on screen = "${instanceName} (${cls}) Toggled"\n;`;
  }
  if (
    cls === 'HSlider' ||
    cls === 'VSlider' ||
    cls === 'Slider' ||
    cls === 'HScrollBar' ||
    cls === 'VScrollBar' ||
    cls === 'ScrollBar' ||
    cls === 'ProgressBar' ||
    cls === 'SpinBox' ||
    cls === 'TextureProgressBar' ||
    cls === 'Range'
  ) {
    return `on start:\n  # ${cls} Range Value Ready\n  value = 50\n;\n\non click:\n  Show on screen = "${instanceName} Value Updated"\n;`;
  }
  if (cls === 'Timer') {
    return `on start:\n  wait = 1s\n  Show on screen = "${instanceName} Timer Tick (1.0s)"\n  loop = forever\n;`;
  }
  if (cls === 'HTTPRequest') {
    return `on start:\n  # Async HTTP Request Node\n  Show on screen = "${instanceName} HTTP Client Ready"\n;`;
  }
  if (cls === 'AnimationPlayer' || cls === 'AnimationTree' || cls === 'AnimationMixer') {
    return `on start:\n  play anim = "Idle"\n;`;
  }
  if (cls.startsWith('AudioStreamPlayer')) {
    return `on start:\n  play audio = "${instanceName}"\n;`;
  }
  if (cls === 'CharacterBody3D' || cls === 'CharacterBody2D') {
    return `on start:\n  speed = 6p\n  move forward = 9p\n;\n\non joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`;
  }
  if (cls === 'Camera3D' || cls === 'XRCamera3D' || cls === 'Camera2D' || cls === 'SpringArm3D') {
    return `on start:\n  camera = ${instanceName}\n  camera follow = Hero_Character\n  camera distance = 8p\n;`;
  }
  return `on start:\n  # ${cls} (${node.categoryPath.join(' -> ')})\n  Show on screen = "${instanceName} [${cls}] Active"\n;`;
}

/**
 * Creates a fully configured GameObject from any node in the Engine Node Tree,
 * respecting 2D, 3D, UI/Control, Viewport/Window, and parent-child relationships.
 */
export function createGameObjectFromEngineNode(
  node: FlattenedEngineNode,
  activeSceneType: '3d' | '2d' | 'quiz_game' | 'create_app' | 'code_editor',
  existingCount = 0,
  parentObjectId?: string | null,
  options?: { stagedOnly?: boolean }
): GameObject {
  try {
    const cleanName =
      existingCount === 0 ? node.nodeClass : `${node.nodeClass}_${existingCount + 1}`;

    // Adapt mappedObjectType if adding a 2D node in 3D or vice versa so it always renders cleanly
    let resolvedType: ObjectType = node.mappedObjectType;
    if (node.domain === '2d' && activeSceneType === '3d') {
      if (resolvedType === 'sprite_2d' || resolvedType === 'cube_2d') resolvedType = 'cube';
      else if (resolvedType === 'box_2d') resolvedType = 'box_3d';
      else if (resolvedType === 'sphere_2d') resolvedType = 'sphere';
      else if (resolvedType === 'capsule_2d') resolvedType = 'capsule_3d';
      else if (resolvedType === 'road_2d') resolvedType = 'road_3d';
      else if (resolvedType === 'jump_pad_2d') resolvedType = 'jump_pad_3d';
      else if (resolvedType === 'character_2d') resolvedType = 'character_3d';
      else if (resolvedType === 'cloud_2d') resolvedType = 'cloud_3d';
    } else if (node.domain === '3d' && activeSceneType === '2d') {
      if (resolvedType === 'cube' || resolvedType === 'invisible_block_3d') resolvedType = 'cube_2d';
      else if (resolvedType === 'box_3d') resolvedType = 'box_2d';
      else if (resolvedType === 'sphere' || resolvedType === 'fire_asteroid_3d') resolvedType = 'sphere_2d';
      else if (resolvedType === 'capsule_3d') resolvedType = 'capsule_2d';
      else if (resolvedType === 'road_3d' || resolvedType === 'plane') resolvedType = 'road_2d';
      else if (resolvedType === 'jump_pad_3d') resolvedType = 'jump_pad_2d';
      else if (resolvedType === 'character_3d') resolvedType = 'character_2d';
      else if (resolvedType === 'cloud_3d') resolvedType = 'cloud_2d';
    }

    const baseObj = createGameObjectFromAsset(
      resolvedType,
      cleanName,
      existingCount,
      undefined,
      { stagedOnly: options?.stagedOnly ?? false }
    );

    const isVerticalUI =
      node.nodeClass.startsWith('V') ||
      node.nodeClass === 'VBoxContainer' ||
      node.nodeClass === 'VFlowContainer' ||
      node.nodeClass === 'VSplitContainer' ||
      node.nodeClass === 'VScrollBar' ||
      node.nodeClass === 'VSlider' ||
      node.nodeClass === 'VSeparator' ||
      node.nodeClass === 'VInspector';

    const nodeConfig: EngineNodeConfig = {
      nodeClass: node.nodeClass,
      parentClass: node.parentClass,
      domain: node.domain,
      categoryPath: node.categoryPath,
      description: node.description,
      value:
        node.nodeClass.includes('Slider') ||
        node.nodeClass.includes('ScrollBar') ||
        node.nodeClass.includes('ProgressBar') ||
        node.nodeClass === 'SpinBox' ||
        node.nodeClass === 'Range'
          ? 65
          : undefined,
      minValue: 0,
      maxValue: 100,
      step: 1,
      checked:
        node.nodeClass === 'CheckButton' || node.nodeClass === 'CheckBox' ? true : undefined,
      orientation: isVerticalUI ? 'vertical' : 'horizontal',
      placeholderText:
        node.nodeClass === 'LineEdit'
          ? 'Enter text...'
          : node.nodeClass === 'CodeEdit'
          ? 'on start:\n  speed = 8p\n;'
          : node.nodeClass === 'TextEdit'
          ? 'Multi-line notes...'
          : undefined,
      dialogTitle:
        node.nodeClass.includes('Dialog') || node.nodeClass === 'Window'
          ? `${node.nodeClass}`
          : undefined,
      dialogText:
        node.nodeClass === 'ConfirmationDialog'
          ? 'Confirm this action in Dark Create?'
          : node.nodeClass === 'FileDialog'
          ? 'res://scenes/main_scene.fa'
          : node.nodeClass === 'AcceptDialog'
          ? 'Operation ready.'
          : undefined,
      optionsList:
        node.nodeClass === 'OptionButton' ||
        node.nodeClass === 'MenuButton' ||
        node.nodeClass === 'PopupMenu' ||
        node.nodeClass === 'ItemList' ||
        node.nodeClass === 'TabBar' ||
        node.nodeClass === 'TabContainer'
          ? ['Option 1', 'Option 2', 'Option 3']
          : undefined,
      waitTimeSec: node.nodeClass === 'Timer' ? 1.0 : undefined,
      oneShot: node.nodeClass === 'Timer' ? false : undefined,
      autostart: node.nodeClass === 'Timer' ? true : undefined,
      endpointUrl:
        node.nodeClass === 'HTTPRequest' ? 'https://api.darkcreate.studio/v1/status' : undefined,
      ikChainLength:
        node.nodeClass.includes('IK') || node.nodeClass.includes('Bone') ? 3 : undefined,
      ikIterations: node.nodeClass.includes('IK') ? 12 : undefined,
      targetBoneName:
        node.nodeClass.includes('IK') || node.nodeClass.includes('Bone') ? 'rightArm' : undefined,
      csgOperation: node.nodeClass.startsWith('CSG') ? 'union' : undefined,
      particleAmount: node.nodeClass.includes('Particles') ? 48 : undefined,
      navigationRadius: node.nodeClass.includes('Navigation') ? 0.6 : undefined,
      xrHandSide: node.nodeClass.includes('Hand') ? 'right' : undefined,
    };

    const isUiHudControl =
      node.domain === 'ui_control' ||
      node.nodeClass === 'Window' ||
      node.nodeClass === 'ShaderGlobalsOverlay' ||
      node.nodeClass === 'StatusIndicator';

    const customHudSize =
      node.nodeClass === 'VirtualJoystick'
        ? 106
        : node.nodeClass.includes('Dialog') ||
          node.nodeClass === 'Window' ||
          node.nodeClass === 'CodeEdit' ||
          node.nodeClass === 'GraphEdit' ||
          node.nodeClass === 'VInspector' ||
          node.nodeClass === 'HInspector' ||
          node.nodeClass.includes('Container')
        ? 210
        : node.nodeClass.includes('Slider') ||
          node.nodeClass.includes('ScrollBar') ||
          node.nodeClass.includes('ProgressBar') ||
          node.nodeClass === 'LineEdit' ||
          node.nodeClass === 'TextEdit'
        ? 170
        : 110;

    const xOffset = 22 + ((existingCount * 14) % 56);
    const yOffset = 24 + ((existingCount * 12) % 52);

    return {
      ...baseObj,
      name: cleanName,
      type: resolvedType,
      nodeClass: node.nodeClass,
      nodeDomain: node.domain,
      nodeParentClass: node.parentClass,
      nodeConfig,
      parentContainerId: parentObjectId || null,
      attachedTo: parentObjectId || baseObj.attachedTo,
      tag: node.nodeClass,
      layer:
        node.defaultLayer ||
        (node.domain === '3d'
          ? '3D'
          : node.domain === '2d'
          ? '2D'
          : node.domain === 'ui_control'
          ? 'UI'
          : 'Default'),
      material: {
        ...baseObj.material,
        color: node.previewColor || baseObj.material.color,
      },
      collider: node.defaultCollider
        ? {
            shape: node.defaultCollider,
            isTrigger: node.nodeClass.startsWith('Area'),
            width: 1,
            height: node.defaultCollider === 'capsule' ? 1.8 : 1,
            depth: 1,
          }
        : baseObj.collider,
      useGravity: node.defaultGravity ?? baseObj.useGravity,
      fireScript: buildFireScriptForEngineNode(node, cleanName),
      textContent: baseObj.textContent || node.nodeClass,
      hudLayout: isUiHudControl
        ? {
            portrait: {
              placed: !(options?.stagedOnly ?? false),
              xPct: node.nodeClass === 'VirtualJoystick' ? 20 : xOffset,
              yPct: node.nodeClass === 'VirtualJoystick' ? 78 : yOffset,
              sizePx: customHudSize,
              opacity: 0.98,
              rotation: 0,
            },
            landscape: {
              placed: !(options?.stagedOnly ?? false),
              xPct: node.nodeClass === 'VirtualJoystick' ? 15 : xOffset,
              yPct: node.nodeClass === 'VirtualJoystick' ? 74 : yOffset,
              sizePx: customHudSize,
              opacity: 0.98,
              rotation: 0,
            },
            deadZone: 0.12,
            label: node.nodeClass,
          }
        : baseObj.hudLayout,
    };
  } catch (err) {
    console.error('[EngineNodeTreeService] Failed to create node object:', err);
    return createGameObjectFromAsset('logic_node', node.nodeClass || 'Node');
  }
}
